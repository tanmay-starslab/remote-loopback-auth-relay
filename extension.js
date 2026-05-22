'use strict';

const vscode = require('vscode');
const os = require('node:os');
const { validateCallbackUrl, sendCallback } = require('./src/relay');

/**
 * Extension activation. This extension intentionally activates only on user commands.
 * @param {vscode.ExtensionContext} context
 */
function activate(context) {
  const relayFromClipboard = vscode.commands.registerCommand(
    'remoteLoopbackAuthRelay.relayFromClipboard',
    async () => {
      const rawUrl = (await vscode.env.clipboard.readText()).trim();
      if (!rawUrl) {
        vscode.window.showErrorMessage(
          'Clipboard is empty. Copy the failed localhost OAuth redirect URL from your browser first.'
        );
        return;
      }
      await validateConfirmAndRelay(rawUrl, true);
    }
  );

  const relayByPaste = vscode.commands.registerCommand(
    'remoteLoopbackAuthRelay.relayByPaste',
    async () => {
      const rawUrl = await vscode.window.showInputBox({
        title: 'Relay a loopback OAuth callback on the remote workspace',
        prompt: 'Paste the complete failed http://localhost:PORT/... callback URL.',
        placeHolder: 'http://localhost:36335/oauth2redirect?state=...&code=...',
        password: true,
        ignoreFocusOut: true,
        validateInput: input => {
          if (!input || !input.trim()) return 'A callback URL is required.';
          try {
            validateCallbackUrl(input.trim());
            return undefined;
          } catch (error) {
            return error instanceof Error ? error.message : String(error);
          }
        }
      });
      if (rawUrl) {
        await validateConfirmAndRelay(rawUrl.trim(), false);
      }
    }
  );

  const showExecutionLocation = vscode.commands.registerCommand(
    'remoteLoopbackAuthRelay.showExecutionLocation',
    () => {
      const host = os.hostname();
      if (vscode.env.remoteName) {
        vscode.window.showInformationMessage(
          `Running on remote extension host "${vscode.env.remoteName}" at machine "${host}".`
        );
      } else {
        vscode.window.showWarningMessage(
          `Running locally on "${host}". Install this extension on the remote workspace target before relaying callbacks.`
        );
      }
    }
  );

  context.subscriptions.push(relayFromClipboard, relayByPaste, showExecutionLocation);

  const config = vscode.workspace.getConfiguration('remoteLoopbackAuthRelay');
  if (vscode.env.remoteName && config.get('showStatusBarButton', true)) {
    const status = vscode.window.createStatusBarItem(vscode.StatusBarAlignment.Left, 100);
    status.name = 'Remote Loopback Auth Relay';
    status.text = '$(key) Relay OAuth';
    status.tooltip = 'Relay a copied localhost OAuth callback from this remote VS Code host.';
    status.command = 'remoteLoopbackAuthRelay.relayFromClipboard';
    status.show();
    context.subscriptions.push(status);
  }
}

/**
 * @param {string} rawUrl
 * @param {boolean} originatedFromClipboard
 */
async function validateConfirmAndRelay(rawUrl, originatedFromClipboard) {
  let callback;
  try {
    callback = validateCallbackUrl(rawUrl);
  } catch (error) {
    vscode.window.showErrorMessage(error instanceof Error ? error.message : String(error));
    return;
  }

  if (!vscode.env.remoteName) {
    const choice = await vscode.window.showWarningMessage(
      'This extension is running locally. The OAuth listener is usually on the remote workspace, so local relay will fail.',
      { modal: true },
      'Relay Anyway'
    );
    if (choice !== 'Relay Anyway') return;
  }

  const choice = await vscode.window.showWarningMessage(
    `Deliver this OAuth callback to loopback listener localhost:${callback.port}${callback.pathname} on the current extension host? The callback URL will not be logged or stored.`,
    { modal: true },
    'Deliver Callback'
  );
  if (choice !== 'Deliver Callback') return;

  const timeoutSeconds = vscode.workspace
    .getConfiguration('remoteLoopbackAuthRelay')
    .get('requestTimeoutSeconds', 30);

  try {
    const response = await sendCallback(callback, Number(timeoutSeconds));
    if (response.statusCode < 200 || response.statusCode >= 400) {
      vscode.window.showErrorMessage(
        `The loopback listener returned HTTP ${response.statusCode}. Begin a fresh sign-in attempt and relay its newest callback URL.`
      );
      return;
    }

    if (
      originatedFromClipboard &&
      vscode.workspace.getConfiguration('remoteLoopbackAuthRelay').get('clearClipboardAfterRelay', true)
    ) {
      const current = await vscode.env.clipboard.readText();
      if (current.trim() === rawUrl) {
        await vscode.env.clipboard.writeText('');
      }
    }

    vscode.window.showInformationMessage(
      `OAuth callback delivered to the remote loopback listener (HTTP ${response.statusCode}). Return to the sign-in panel.`
    );
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    vscode.window.showErrorMessage(
      `Could not reach the loopback listener on this extension host: ${message}. Start a fresh sign-in attempt and relay its newest callback immediately.`
    );
  }
}

function deactivate() {}

module.exports = { activate, deactivate };
