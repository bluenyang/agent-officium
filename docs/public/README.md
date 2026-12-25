# Operator guide

## Staging a revision

Use Linux with a user systemd manager, the [development toolchain](../INSTALLATION.md) and a local address in your lab subnet. From the main checkout, create `.loctx/staging/stage.env` with two lines. Substitute your own dedicated host address, unused port and allowed subnet.

```dotenv
LISTEN_ADDR=192.0.2.10:18080
ALLOWED_CIDR=192.0.2.0/24
```

Run `bash script/stage.sh HEAD`. The script builds a Git archive under `.loctx/staging/`, checks the candidate on loopback and switches the user service to the verified snapshot. Its address must belong to the allowed network. Source filtering uses the TCP peer. When using a wildcard container bind, include loopback in any allowlist needed for a local health probe.

Check `systemctl --user status agent-officium` and `journalctl --user -u agent-officium`. Use `loginctl show-user "$USER" -p Linger` to check whether the user manager persists after logout. Inspect `/readyz` and `/api/version` from the lab. A failed switch restores the previous build. To roll back deliberately, pass the earlier SHA to the same script. To stop staging, run `systemctl --user disable --now agent-officium`.

## Releases

From Actions, select **Release** on master. Start with dry run enabled. An authorized operator may also run `gh workflow run release.yml --ref master -f release_type=patch -f dry_run=true`. Read the computed version and revision in the summary.

Select major, minor, patch or rc, or specify a core version. The optional suffix overrides automatic RC numbering. A real run tags the verified revision, publishes the versioned image to GHCR and creates a draft release. Only a current stable version updates `latest`. Check the draft and package visibility before publishing. If interrupted, retry the same revision with the explicit version and suffix in the run summary. Conflicting artifacts require investigation.
