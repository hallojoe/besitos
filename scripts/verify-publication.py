#!/usr/bin/env python3
"""Download published packages and compare their payloads with the staged manifest."""
import argparse
import base64
import hashlib
import io
import json
import os
from pathlib import Path
import re
import time
import urllib.error
import urllib.parse
import urllib.request
import zipfile

from package_version import validate_version


class SafeRedirect(urllib.request.HTTPRedirectHandler):
    def redirect_request(self, request, fp, code, message, headers, newurl):
        address(newurl)
        redirected = super().redirect_request(request, fp, code, message, headers, newurl)
        if redirected is not None and urllib.parse.urlsplit(request.full_url).hostname != urllib.parse.urlsplit(newurl).hostname:
            redirected.remove_header('Authorization')
        return redirected


def address(url):
    parsed = urllib.parse.urlsplit(url)
    if parsed.scheme != 'https' or not parsed.hostname or parsed.username or parsed.password or parsed.fragment or parsed.port not in (None, 443):
        raise ValueError('Package URLs must use HTTPS without embedded credentials')
    return parsed


def fetch(url, owner='', token=''):
    parsed = address(url)
    headers = {'User-Agent': 'Besitos-publication-verification'}
    if token and parsed.hostname == 'nuget.pkg.github.com':
        headers['Authorization'] = 'Basic ' + base64.b64encode(f'{owner}:{token}'.encode()).decode()
    with urllib.request.build_opener(SafeRedirect()).open(urllib.request.Request(url, headers=headers), timeout=15) as response:
        data = response.read(64 * 1024 * 1024 + 1)
    if len(data) > 64 * 1024 * 1024:
        raise ValueError('Package response exceeds the verification limit')
    return data


def payload(data):
    with zipfile.ZipFile(io.BytesIO(data)) as archive:
        entries = [entry for entry in archive.infolist() if not entry.is_dir()]
        if len({entry.filename for entry in entries}) != len(entries) or sum(entry.file_size for entry in entries) > 256 * 1024 * 1024:
            raise ValueError('Invalid package archive bounds')
        # NuGet adds a repository signature. Every other file must remain identical.
        return {entry.filename: hashlib.sha256(archive.read(entry)).hexdigest()
                for entry in entries if entry.filename != '.signature.p7s'}


def verify(directory, registry, owner='', token='', timeout=300):
    directory = Path(directory)
    manifest = json.loads((directory / 'manifest.json').read_text())
    version = manifest['version']
    validate_version(version)
    if not 1 <= timeout <= 900:
        raise ValueError('Invalid verification timeout')
    if registry not in ('nuget', 'github'):
        raise ValueError('Unknown registry')
    if registry == 'github' and (not re.fullmatch(r'[A-Za-z0-9-]+', owner) or not token):
        raise ValueError('GitHub package verification requires the owner and workflow token')
    index = 'https://api.nuget.org/v3/index.json' if registry == 'nuget' else f'https://nuget.pkg.github.com/{owner}/index.json'
    credentials = (os.environ.get('GITHUB_ACTOR', owner), token) if registry == 'github' else ('', '')
    resources = json.loads(fetch(index, *credentials))['resources']
    bases = [resource['@id'] for resource in resources if resource.get('@type') == 'PackageBaseAddress/3.0.0']
    if len(bases) != 1 or address(bases[0]).hostname != address(index).hostname:
        raise ValueError('Unexpected package content endpoint')
    base = bases[0].rstrip('/') + '/'
    expected = {}
    for name in manifest['packages']:
        if not re.fullmatch(r'[A-Za-z0-9_.-]+', name) or name in expected:
            raise ValueError('Invalid package selection')
        filename = f'{name}.{version}.nupkg'
        data = (directory / filename).read_bytes()
        if hashlib.sha256(data).hexdigest() != manifest['sha256'][filename]:
            raise ValueError('Staged package differs from its manifest')
        expected[name] = payload(data)
    if not expected:
        raise ValueError('No packages selected')
    verified = {}
    last_errors = {}
    deadline = time.monotonic() + timeout
    while expected:
        for name in list(expected):
            lower, normalized = name.lower(), version.lower()
            url = f'{base}{lower}/{normalized}/{lower}.{normalized}.nupkg'
            try:
                data = fetch(url, *credentials)
            except urllib.error.HTTPError as error:
                if error.code not in (404, 408, 429) and error.code < 500:
                    raise ValueError(f'{registry} rejected package verification with HTTP {error.code}') from None
                last_errors[name] = f'HTTP {error.code}'
                continue
            except (urllib.error.URLError, TimeoutError) as error:
                last_errors[name] = type(error).__name__
                continue
            if payload(data) != expected[name]:
                raise ValueError(f'Published package content differs: {name}')
            verified[name] = hashlib.sha256(data).hexdigest()
            del expected[name]
            print(f'Verified {registry}: {name} {version}')
        if expected:
            if time.monotonic() >= deadline:
                pending = ', '.join(f'{name} ({last_errors[name]})' for name in sorted(expected))
                raise ValueError('Published packages did not become available: ' + pending)
            time.sleep(10)
    report = {'registry': registry, 'version': version, 'commit': manifest['commit'], 'packages': verified,
              'comparison': 'Every package payload file matched; repository signatures excluded'}
    (directory / f'verification-{registry}.json').write_text(json.dumps(report, indent=2) + '\n')
    return report


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--registry', choices=('nuget', 'github'), required=True)
    parser.add_argument('--directory', type=Path, default=Path('.artifacts/publish'))
    parser.add_argument('--timeout', type=int, default=300)
    args = parser.parse_args()
    verify(args.directory, args.registry, os.environ.get('GITHUB_REPOSITORY_OWNER', ''), os.environ.get('GITHUB_TOKEN', ''), args.timeout)


if __name__ == '__main__':
    try:
        main()
    except Exception as error:
        # Transport errors can contain private signed URLs. Never print credentials or raw response bodies.
        message = str(error) if type(error) is ValueError else type(error).__name__
        raise SystemExit('Publication verification failed: ' + message) from None
