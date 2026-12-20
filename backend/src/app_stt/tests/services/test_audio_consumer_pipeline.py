import asyncio
from unittest.mock import patch

from channels.testing import WebsocketCommunicator
from django.test import SimpleTestCase

from app_stt.pipeline import pipeline as pipeline_module
from app_stt.services.audio_consumers import AudioConsumer


class AudioConsumerPipelineTests(SimpleTestCase):
    def test_first_connection_creates_pipeline_and_next_connection_reuses_it(self):
        created = []

        class FakePipeline:
            def __init__(self):
                created.append(self)

        async def connect_twice():
            communicators = []
            for _ in range(2):
                communicator = WebsocketCommunicator(AudioConsumer.as_asgi(), "/ws/audio")
                self.assertTrue((await communicator.connect())[0])
                communicators.append(communicator)
            for communicator in communicators:
                await communicator.disconnect()

        with (
            patch.object(pipeline_module, "Pipeline", FakePipeline),
            patch.object(pipeline_module, "_pipeline", None),
        ):
            self.assertEqual(created, [])
            asyncio.run(connect_twice())
            self.assertEqual(len(created), 1)
            self.assertIs(pipeline_module.get_pipeline(), created[0])
