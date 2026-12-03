# Security scope

The Python service is intended for a trusted local machine and binds to
127.0.0.1:8095. It is not authenticated, currently permits cross-origin requests,
and includes a shutdown endpoint. Do not expose it through port forwarding, a
public reverse proxy or a shared server. Public GitHub source availability does
not imply that the backend is ready for public hosting.

Audio inference is local. The UI can request fonts, taxon information and images
from third parties. Do not include private recordings or personal paths in issues.

For a vulnerability, use GitHub's private vulnerability reporting if the repository
owner has enabled it; otherwise contact the maintainer privately through the
contact channel at https://dataquorum.net. There is no guaranteed response SLA.
