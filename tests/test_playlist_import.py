import unittest

from scripts.import_playlist import parse_playlist


class PlaylistImportTests(unittest.TestCase):
    def video_html(self, duration='[2:15]', url='https://www.youtube.com/watch?v=example0001'):
        return (
            '<section data-day="1"><h2>~29204245 min</h2><label>'
            '<input type="checkbox" data-id="example0001">'
            f'<span><a class="vtitle" href="{url}">Arms &amp; core</a>'
            f'<span class="vmeta">{duration}</span>'
            '<span class="tag">Core</span><span class="tag ch">Coach</span>'
            '</span></label></section><script>throw new Error("never run")</script>'
        )

    def test_extracts_individual_durations_and_metadata_not_broken_day_totals(self):
        video = parse_playlist(self.video_html())[0]
        self.assertEqual(video, {
            'day': 1, 'id': 'example0001',
            'url': 'https://www.youtube.com/watch?v=example0001',
            'title': 'Arms & core', 'category': 'Core', 'channel': 'Coach',
            'durationSeconds': 135
        })

    def test_missing_duration_is_not_invented(self):
        self.assertIsNone(parse_playlist(self.video_html('[]'))[0]['durationSeconds'])

    def test_rejects_bad_links_and_duplicate_videos(self):
        with self.assertRaisesRegex(ValueError, 'Invalid video link'):
            parse_playlist(self.video_html(url='javascript:alert(1)'))
        with self.assertRaisesRegex(ValueError, 'Duplicate'):
            parse_playlist(self.video_html() + self.video_html())
