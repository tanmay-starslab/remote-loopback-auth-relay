# Contributing

1. Fork the repository and create a branch.
2. Make focused changes.
3. Run the test suite:

   ```bash
   npm test
   ```

4. Package locally before proposing a release-affecting change:

   ```bash
   npm run package
   ```

Security-sensitive changes must preserve the extension's narrow allow-list model. Do not broaden the extension into a general request-forwarding utility.
