import json
import shutil
import tempfile
from django.contrib.auth import get_user_model
from django.core.files.uploadedfile import SimpleUploadedFile
from django.test import override_settings
from rest_framework import status
from rest_framework.test import APITestCase

User = get_user_model()


class ResourceUploadAndDeleteTests(APITestCase):
    def setUp(self):
        self.temp_media = tempfile.mkdtemp()
        self.student = User.objects.create_user(
            username='student1',
            email='student1@example.com',
            password='Password123!',
            role='student',
        )
        self.other_student = User.objects.create_user(
            username='student2',
            email='student2@example.com',
            password='Password123!',
            role='student',
        )

    def tearDown(self):
        shutil.rmtree(self.temp_media, ignore_errors=True)

    def test_upload_list_and_delete_own_resource(self):
        with override_settings(MEDIA_ROOT=self.temp_media):
            self.client.force_authenticate(user=self.student)
            uploaded = SimpleUploadedFile('notes.pdf', b'%PDF-1.4 test content', content_type='application/pdf')

            create_res = self.client.post(
                '/api/v1/resources/',
                {
                    'title': 'My Notes',
                    'description': 'Self notes',
                    'resource_type': 'pdf',
                    'file': uploaded,
                    'is_public': 'true',
                    'tags': json.dumps(['CS 202', 'PDF Notes']),
                },
                format='multipart',
            )
            self.assertEqual(create_res.status_code, status.HTTP_201_CREATED)
            resource_id = create_res.data['id']
            self.assertEqual(create_res.data['file_size'], len(b'%PDF-1.4 test content'))
            self.assertEqual(create_res.data['tags'], ['CS 202', 'PDF Notes'])

            list_res = self.client.get('/api/v1/resources/')
            self.assertEqual(list_res.status_code, status.HTTP_200_OK)
            results = list_res.data.get('results', list_res.data)
            self.assertEqual(len(results), 1)
            self.assertEqual(results[0]['id'], resource_id)

            # Other student cannot delete someone else's resource
            self.client.force_authenticate(user=self.other_student)
            forbidden_del = self.client.delete(f'/api/v1/resources/{resource_id}/')
            self.assertEqual(forbidden_del.status_code, status.HTTP_403_FORBIDDEN)

            # Owner can delete their own resource
            self.client.force_authenticate(user=self.student)
            delete_res = self.client.delete(f'/api/v1/resources/{resource_id}/')
            self.assertEqual(delete_res.status_code, status.HTTP_204_NO_CONTENT)
