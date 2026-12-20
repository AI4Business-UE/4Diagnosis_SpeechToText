import os
import sys
from django.apps import AppConfig


class AppSttConfig(AppConfig):
    default_auto_field = 'django.db.models.BigAutoField'
    name = 'app_stt'

    def ready(self): 
        # Django is initialized by pytest during tests; skip eagerly building the ML pipeline there.
        if os.environ.get("TESTING") or "pytest" in sys.modules:
            return

        import logging
        from app_stt.pipeline import get_pipeline
        logger = logging.getLogger(__name__)
        
        logger.info("Initializing ML Pipeline into memory...")
        get_pipeline()
        logger.info("ML Pipeline ready.")