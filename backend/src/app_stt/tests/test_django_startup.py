import os
import subprocess
import sys
from pathlib import Path

from django.test import SimpleTestCase


BACKEND_DIR = Path(__file__).resolve().parents[3]
SRC_DIR = BACKEND_DIR / "src"
MANAGE_PY = SRC_DIR / "manage.py"


def _environment_without_host_configuration():
    env = os.environ.copy()
    env["OPENROUTER_API_KEY"] = ""
    env["OPENAI_API_KEY"] = ""
    env.pop("LLM_HOST", None)
    env.pop("TESTING", None)
    return env


def _run_python(arguments, cwd):
    return subprocess.run(
        [sys.executable, *arguments],
        cwd=cwd,
        env=_environment_without_host_configuration(),
        capture_output=True,
        text=True,
        timeout=120,
    )


class DjangoStartupTests(SimpleTestCase):
    def test_management_commands_succeed_without_host_api_keys_and_testing_flag(self):
        for command in (["check"], ["shell", "-c", "pass"], ["migrate", "--plan"]):
            with self.subTest(command=command):
                result = _run_python([str(MANAGE_PY), *command], cwd=BACKEND_DIR)

                self.assertEqual(result.returncode, 0, result.stderr)

    def test_management_check_does_not_construct_pipeline_or_load_ml_models(self):
        script = (
            "import os, sys\n"
            "os.environ.setdefault('DJANGO_SETTINGS_MODULE', 'stt.settings')\n"
            "import django\n"
            "django.setup()\n"
            "from django.core.management import call_command\n"
            "call_command('check')\n"
            "heavy_modules = [\n"
            "    'app_stt.pipeline.pipeline',\n"
            "    'transformers',\n"
            "    'sentence_transformers',\n"
            "    'fastembed',\n"
            "]\n"
            "loaded = [name for name in heavy_modules if name in sys.modules]\n"
            "assert not loaded, f'Unexpectedly loaded ML modules: {loaded}'\n"
        )

        result = _run_python(["-c", script], cwd=SRC_DIR)

        self.assertEqual(result.returncode, 0, result.stderr)
