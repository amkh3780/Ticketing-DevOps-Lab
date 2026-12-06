#!/usr/bin/env python3
"""Reject sensitive tracked/staged paths without reading or printing their contents."""
from pathlib import PurePosixPath
import argparse
import subprocess
import sys


def forbidden(name):
    p = PurePosixPath(name.lower())
    parts = p.parts
    return (any(part == '.env' or part.startswith('.env.') and part != '.env.example' for part in parts)
            or any(part in {'.aws', '.ssh', '.kube', '.docker', '.gnupg', '.terraform', '.runtime', 'runtime-private', 'runtime', 'build', 'dist', 'node_modules', '.cache'} for part in parts)
            or p.name.endswith('.env') or '.env.' in p.name and p.name != '.env.example'
            or p.name.endswith(('.tfstate', '.tfstate.backup'))
            or p.name.startswith('cookies') and p.suffix == '.txt'
            or p.name in {'kubeconfig', 'credentials', 'id_rsa', 'id_ed25519', '.npmrc', '.netrc'}
            or p.suffix in {'.pem', '.key', '.p12', '.pfx', '.kubeconfig', '.bson', '.dump', '.archive', '.log'}
            or any(part in {'dump', 'dumps', 'backups'} for part in parts))


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--staged', action='store_true')
    parser.add_argument('--base', help='Also check added/modified paths in every introduced commit')
    args = parser.parse_args()
    command = ['git', 'diff', '--cached', '--name-only', '--diff-filter=ACMR', '-z'] if args.staged else ['git', 'ls-files', '-z']
    paths = subprocess.check_output(command).decode().split('\0')
    if args.base:
        commits = subprocess.check_output(['git', 'rev-list', args.base + '..HEAD'], text=True).splitlines()
        for commit in commits:
            paths += subprocess.check_output(['git', 'diff-tree', '--root', '-m', '--no-commit-id', '--name-only', '--diff-filter=ACMR', '-r', '-z', commit]).decode().split('\0')
    bad = [name for name in paths if name and forbidden(name)]
    if bad:
        print('Blocked sensitive paths (contents withheld):', *bad, sep='\n', file=sys.stderr)
        return 1
    print('Sensitive-path policy passed.')
    return 0


if __name__ == '__main__':
    sys.exit(main())
