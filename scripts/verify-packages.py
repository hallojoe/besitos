"""Pack the Release build and exercise the packages outside the solution."""
import argparse
import os
from pathlib import Path
import shutil
import subprocess
from tempfile import TemporaryDirectory
from xml.sax.saxutils import quoteattr

from package_version import PACKAGE_DESCRIPTIONS, TARGET_FRAMEWORKS, check_archive, package_projects, validate_version


def pack(root, output, version):
    output.mkdir(parents=True, exist_ok=True)
    for name, project in package_projects(root).items():
        archives = [output / f'{name}.{version}.{ext}' for ext in ('nupkg', 'snupkg')]
        for archive in archives:
            archive.unlink(missing_ok=True)
        subprocess.run([
            'dotnet', 'pack', str(project), '-c', 'Release', '--no-build', '-o', str(output),
            f'-p:Version={version}', f'-p:PackageVersion={version}',
            f'-p:Description={PACKAGE_DESCRIPTIONS[name]}', '-p:Authors=hallojoe',
            '-p:RepositoryUrl=https://github.com/hallojoe/besitos', '-p:RepositoryType=git',
            '-p:IncludeSymbols=true', '-p:SymbolPackageFormat=snupkg',
        ], cwd=root, check=True)
        for archive in archives:
            check_archive(archive, name, version)


def test_consumer(root, packages, version, work):
    shutil.copyfile(root / 'global.json', work / 'global.json')
    shutil.copyfile(root / 'scripts/package-consumer.cs', work / 'Program.cs')
    references = '\n'.join(
        f'    <PackageReference Include="{name}" Version="[{version}]" />'
        for name in PACKAGE_DESCRIPTIONS
    )
    (work / 'Consumer.csproj').write_text(f'''<Project Sdk="Microsoft.NET.Sdk">
  <PropertyGroup>
    <TargetFrameworks>{';'.join(TARGET_FRAMEWORKS)}</TargetFrameworks>
    <OutputType>Exe</OutputType>
    <ImplicitUsings>enable</ImplicitUsings>
    <Nullable>enable</Nullable>
  </PropertyGroup>
  <ItemGroup>
{references}
  </ItemGroup>
</Project>
''')
    (work / 'NuGet.Config').write_text(f'''<configuration>
  <packageSources>
    <clear />
    <add key="staged" value={quoteattr(str(packages))} />
    <add key="nuget" value="https://api.nuget.org/v3/index.json" />
  </packageSources>
  <packageSourceMapping>
    <packageSource key="staged"><package pattern="Besitos*" /></packageSource>
    <packageSource key="nuget"><package pattern="*" /></packageSource>
  </packageSourceMapping>
</configuration>
''')
    env = dict(os.environ, NUGET_PACKAGES=str(work / 'cache'))
    subprocess.run(['dotnet', 'restore', 'Consumer.csproj', '--configfile', 'NuGet.Config'], cwd=work, env=env, check=True)
    for framework in TARGET_FRAMEWORKS:
        subprocess.run(['dotnet', 'run', '--project', 'Consumer.csproj', '-c', 'Release', '-f', framework,
                        '--no-restore', '--', version, *PACKAGE_DESCRIPTIONS], cwd=work, env=env, check=True)


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--version', required=True)
    version = parser.parse_args().version
    validate_version(version)
    root = Path(__file__).resolve().parent.parent
    output = root / '.artifacts/package-checks'
    pack(root, output, version)
    with TemporaryDirectory(prefix='besitos-package-consumer-') as temporary:
        test_consumer(root, output, version, Path(temporary))
