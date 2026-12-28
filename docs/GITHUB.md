# Publish to GitHub when you are ready

Nothing has been uploaded. The project is kept local at your request.

## Before publishing

1. Choose and check your product name. “Stride Local” is a temporary working name.
2. Review the README, MIT licence, third-party notices, and test limitations.
3. Add your support and security-reporting contact details.
4. Confirm that no customer data, private screenshots, credentials, model weights, or personal files are staged.
5. Keep `.venv`, `node_modules`, build outputs, and model downloads out of Git. The included `.gitignore` handles these folders.

## Connect a new empty repository

Create an empty repository on GitHub. Do not initialize it with a README because this folder already has one. Then run these commands **inside the project folder**:

```sh
git status
git remote add origin https://github.com/YOUR_USERNAME/YOUR_REPOSITORY.git
git push -u origin main
```

The local handoff includes an initial commit. If you extracted the source ZIP instead, first run:

```sh
git init -b main
git add .
git commit -m "Initial Stride Local prototype"
```

GitHub may ask you to sign in. Use your own account; do not paste an access token into a source file.

## Automated checks and builds

- **Check source** runs on pushes and pull requests.
- **Build unsigned beta installers** runs only when you start it in the repository’s Actions tab.
- Build artifacts are downloadable from the workflow run. The workflow does not publish a release automatically.
- CI is provided but has not been run on GitHub during the local-only handoff.

Read [PACKAGING.md](PACKAGING.md) before sharing installer artifacts publicly.

