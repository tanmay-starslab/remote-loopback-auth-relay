# Remote Loopback Auth Relay

A focused VS Code extension for completing localhost OAuth callbacks when the authentication listener is running on a **remote VS Code workspace** but the sign-in browser is running on your local computer.

## The problem

A remote extension can start an OAuth callback listener on the remote machine:

```text
Remote host: http://localhost:36335/oauth2redirect
```

The browser completing the login opens on your local computer. The identity provider redirects that browser to the same URL, but `localhost` now refers to your laptop rather than the remote host. The remote extension never receives the authorization callback.

**Remote Loopback Auth Relay** performs only the missing final hop:

```text
Copy failed browser callback URL
        ↓
Run Relay OAuth in the remote VS Code window
        ↓
Remote extension host requests its own localhost callback listener
        ↓
The original sign-in completes
```

## Known use case

This solves the callback mismatch observed when signing in to **Gemini Code Assist** from a VS Code window attached to a remote HPC/SSH environment. It is not affiliated with or endorsed by Google, Gemini, Microsoft, VS Code, ASU, or any HPC provider.

The mechanism is generic and may work for other remote VS Code authentication flows that use an HTTP loopback callback with `code` and `state` query parameters.

## Install

### From the VS Code Marketplace

After publication:

```bash
code --install-extension TanmaySingh97.remote-loopback-auth-relay
```

When using Remote-SSH, Remote Tunnels, or another remote workspace, install the extension on the **remote target**, not only on the local machine.

### From a VSIX package

```bash
code --install-extension remote-loopback-auth-relay-0.1.0.vsix
```

In a connected remote VS Code window, verify the remote installation using:

```text
Remote Loopback Auth: Show Execution Location
```

It should report the remote machine where the sign-in listener is running.

## Usage

1. Open the VS Code window connected to the remote server or HPC environment.
2. Initiate the Google/Gemini or other supported sign-in flow from the remote extension.
3. Complete sign-in in the local browser.
4. When the browser reaches an unreachable URL similar to:

   ```text
   http://localhost:36335/oauth2redirect?state=...&code=...
   ```

   copy the complete URL from the address bar.
5. In the **remote VS Code window**, click the status-bar item **Relay OAuth**, or run:

   ```text
   Remote Loopback Auth: Relay Callback URL from Clipboard
   ```

6. Confirm the relay and return to the original extension's sign-in panel.

A callback is short-lived. If the remote listener has expired or refuses the connection, begin a fresh sign-in attempt and relay its new callback URL immediately.

## Commands

| Command | Purpose |
|---|---|
| `Remote Loopback Auth: Relay Callback URL from Clipboard` | Relays a callback URL copied from the browser. |
| `Remote Loopback Auth: Paste and Relay Callback URL` | Accepts the callback in a masked input box. |
| `Remote Loopback Auth: Show Execution Location` | Confirms whether this extension is running locally or on the remote target. |

## Settings

| Setting | Default | Purpose |
|---|---:|---|
| `remoteLoopbackAuthRelay.requestTimeoutSeconds` | `30` | Timeout while contacting the remote loopback listener. |
| `remoteLoopbackAuthRelay.clearClipboardAfterRelay` | `true` | Clears the callback URL after successful clipboard-based relay. |
| `remoteLoopbackAuthRelay.showStatusBarButton` | `true` | Displays the `Relay OAuth` status-bar action in remote workspaces. |

## Security model

OAuth callback URLs contain short-lived authorization codes and must be treated as secrets.

This extension is deliberately restricted:

- It activates only after an explicit command.
- It accepts only `http://localhost`, `http://127.0.0.1`, and `http://[::1]` callback URLs.
- It requires an explicit port and the OAuth `code` and `state` query parameters.
- It permits only common OAuth callback paths: `/oauth2redirect`, `/oauth/callback`, and `/callback`.
- It requests confirmation before delivery.
- It does not log or persist the callback URL.
- It clears the clipboard after successful clipboard-based relay by default.

The extension does **not** capture browser traffic, read clipboard contents automatically, authenticate on your behalf, or bypass provider authentication.

Report security issues as described in [SECURITY.md](SECURITY.md).

## Limitations

- The browser callback still needs to be copied manually.
- The authentication listener must still be active on the remote workspace when the callback is relayed.
- Flows using HTTPS loopback URLs, custom URI schemes, device-code authentication, or callback paths outside the fixed allow-list are intentionally not supported.
- This extension should be installed only in trusted remote workspaces.

## Development

```bash
git clone https://github.com/tanmay-starslab/remote-loopback-auth-relay.git
cd remote-loopback-auth-relay
npm test
npm run package
```

Press `F5` in VS Code from the repository to open an Extension Development Host for command-level testing.

## Packaging and publication

```bash
npm install -g @vscode/vsce
npm test
vsce package
vsce login TanmaySingh97
vsce publish
```

## License

MIT
