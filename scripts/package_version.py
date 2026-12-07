"""Shared version and artifact validation for package verification and publication."""
import re
import xml.etree.ElementTree as ET
import zipfile


TARGET_FRAMEWORKS = ('net10.0', 'net11.0')


def validate_version(version):
    number = r'(?:0|[1-9][0-9]*)'
    match = re.fullmatch(rf'{number}\.{number}\.{number}(?:-([A-Za-z0-9-]+(?:\.[A-Za-z0-9-]+)*))?', version)
    if not match:
        raise ValueError('Use a three-part NuGet version, with an optional prerelease suffix; build metadata is not allowed')
    suffix = match[1]
    if suffix and any(part.isdigit() and len(part) > 1 and part.startswith('0') for part in suffix.split('.')):
        raise ValueError('Numeric prerelease identifiers must not contain leading zeros')
    return suffix is not None


def version_from_tag(tag):
    if not isinstance(tag, str):
        raise ValueError('Release tag must be a version, optionally prefixed with v')
    version = tag.removeprefix('v')
    validate_version(version)
    return version


def check_archive(path, package_id, version):
    with zipfile.ZipFile(path) as archive:
        specs = [name for name in archive.namelist() if name.endswith('.nuspec')]
        if len(specs) != 1:
            raise ValueError(f'Expected one nuspec in {path.name}')
        spec = ET.fromstring(archive.read(specs[0]))
        actual_id = spec.findtext('.//{*}metadata/{*}id')
        actual_version = spec.findtext('.//{*}metadata/{*}version')
        if (actual_id, actual_version) != (package_id, version):
            raise ValueError(f'Package metadata mismatch: {path.name}')
        extension = 'pdb' if path.suffix == '.snupkg' else 'dll'
        for framework in TARGET_FRAMEWORKS:
            payload = f'lib/{framework}/{package_id}.{extension}'
            if payload not in archive.namelist():
                raise ValueError(f'Missing {payload} in {path.name}')
        for dependency in spec.findall('.//{*}dependency'):
            if dependency.get('id', '').startswith('Besitos') and dependency.get('version') != version:
                raise ValueError(f'Package dependency version mismatch: {path.name}, {dependency.get("id")}')


# Only these libraries belong to the public distribution.
PACKAGE_DESCRIPTIONS = {
    'Besitos': 'Contracts for durable background commands and queue providers.',
    'Besitos.Administration': 'Administration services and HTTP endpoints for Besitos queues.',
    'Besitos.AzureStorage': 'Azure Storage Queues provider for Besitos.',
    'Besitos.Console': 'Browser console assets for Besitos queue administration.',
    'Besitos.Delivery': 'Polling and lease management for Besitos delivery sessions.',
    'Besitos.Email': 'Email command handlers for Besitos.',
    'Besitos.Postgres': 'PostgreSQL provider for Besitos.',
    'Besitos.Sqlite': 'SQLite provider for Besitos.',
    'Besitos.SqlServer': 'SQL Server provider for Besitos.',
    'Besitos.Storage': 'Shared relational queue storage for Besitos.',
    'Besitos.Worker': 'Background command execution and worker registration for Besitos.',
}


def package_projects(root):
    return {name: root / 'src' / name / f'{name}.csproj' for name in PACKAGE_DESCRIPTIONS}
