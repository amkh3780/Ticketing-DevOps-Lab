#!/usr/bin/env python3
"""Reject sensitive tracked/staged paths without reading or printing their contents."""
from pathlib import PurePosixPath
import subprocess
import sys


def forbidden(name):
    p = PurePosixPath(name.lower())
    parts = p.parts
    return (any(part == '.env' or part.startswith('.env.') and part != '.env.example' for part in parts)
            or any(part in {'.aws', '.ssh', '.kube', '.runtime', 'runtime-private'} for part in parts)
            or p.name.startswith('cookies') and p.suffix == '.txt'
            or p.name in {'kubeconfig', 'credentials', 'id_rsa', 'id_ed25519', '.npmrc', '.netrc'}
            or p.suffix in {'.pem', '.key', '.p12', '.pfx', '.kubeconfig', '.bson', '.dump', '.archive'}
            or any(part in {'dump', 'dumps', 'backups'} for part in parts))


def main():
    command = ['git', 'diff', '--cached', '--name-only', '--diff-filter=ACMR', '-z'] if '--staged' in sys.argv else ['git', 'ls-files', '-z']
    paths = subprocess.check_output(command).decode().split('\0')
    bad = [name for name in paths if name and forbidden(name)]
    if bad:
        print('Blocked sensitive paths (contents withheld):', *bad, sep='\n', file=sys.stderr)
        return 1
    print('Sensitive-path policy passed.')
    return 0


if __name__ == '__main__':
    sys.exit(main())
