# Branch Protection Rules

This document describes the branch protection rules for the workflow-app repository.

## Main Branch Protection

Apply these settings to the `main` branch:

### Required Status Checks
- [x] Require status checks to pass before merging
  - [x] Require branches to be up to date before merging
  - Required checks:
    - `CI / Lint`
    - `CI / Type Check`
    - `CI / Test`
    - `CI / Build`

### Pull Request Reviews
- [x] Require pull request reviews before merging
  - Required approving reviews: 1
  - [x] Dismiss stale pull request approvals when new commits are pushed
  - [x] Require review from CODEOWNERS
  - [ ] Restrict who can dismiss pull request reviews

### Restrictions
- [x] Restrict who can push to matching branches
  - Only allow:
    - Repository administrators
    - GitHub Actions bot (for automated releases)

### Additional Settings
- [x] Require linear history
- [x] Include administrators
- [x] Restrict force pushes
- [x] Restrict deletions
- [x] Require conversation resolution before merging
- [x] Require signed commits (optional, based on team preference)

## Develop Branch Protection

Apply these settings to the `develop` branch:

### Required Status Checks
- [x] Require status checks to pass before merging
  - Required checks:
    - `CI / Lint`
    - `CI / Type Check`
    - `CI / Test`

### Pull Request Reviews
- [x] Require pull request reviews before merging
  - Required approving reviews: 1
  - [x] Dismiss stale pull request approvals when new commits are pushed

### Additional Settings
- [x] Require linear history
- [x] Restrict force pushes
- [x] Restrict deletions

## Setting Up Protection Rules

1. Go to Settings → Branches in your GitHub repository
2. Click "Add rule" for each branch
3. Apply the settings described above
4. Save the protection rules

## Bypass for Emergency Fixes

In case of emergency fixes:
1. Create a pull request as usual
2. Request review from a repository admin
3. Admin can merge with their admin privileges if absolutely necessary
4. Document the emergency fix in the PR description