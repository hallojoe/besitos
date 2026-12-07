"""Locate the binaries used by system tests and benchmarks."""
import os
from pathlib import Path


TARGET_FRAMEWORK = os.environ.get('BESITOS_TEST_FRAMEWORK', 'net11.0')


def assembly_path(project, configuration='Debug'):
    directory = Path(__file__).resolve().parents[1] / project
    return directory / 'bin' / configuration / TARGET_FRAMEWORK / f'{project}.dll'
