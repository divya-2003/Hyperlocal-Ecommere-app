# Security Policy

## Supported project

This policy applies to **Kartogo** in this repository.

## Reporting a vulnerability

Please do not publish exploitable vulnerability details, credentials, access tokens, personal data or proof-of-concept secrets in a public issue.

Use GitHub's private vulnerability reporting feature for this repository if it is enabled. If it is not available, contact the repository owner privately through their GitHub profile and include:
- A concise description and potential impact
- Steps to reproduce in a safe test environment
- Any suggested mitigation

Do not include real customer data or live credentials in a report.

## Secret exposure

If a credential may have been committed:
1. Revoke or rotate it with the service provider immediately.
2. Review provider logs and access history where available.
3. Replace it with a newly issued value in the deployment secret manager.
4. Remove the credential from tracked files and review Git history. A new commit deleting a file does not erase earlier commits or external copies.

## Responsible testing

Only test systems and data you own or are explicitly authorized to assess. Avoid disrupting availability or accessing other users' information.
