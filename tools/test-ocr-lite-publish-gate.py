#!/usr/bin/env python3
"""Regression tests for preservation of existing OCR holds."""
import contextlib
import importlib.util
import io
import json
import os
from pathlib import Path
import subprocess
import tempfile
import unittest

HERE = Path(__file__).resolve().parent
SPEC = importlib.util.spec_from_file_location('ocr_gate', HERE / 'ocr-lite-publish-gate.py')
GATE = importlib.util.module_from_spec(SPEC)
SPEC.loader.exec_module(GATE)
BOOK = 'data/books/test-book.json'


def git(*args):
    return subprocess.check_output(['git', *args], text=True, stderr=subprocess.PIPE).strip()


class OCRHoldTests(unittest.TestCase):
    def setUp(self):
        self.here = Path.cwd()
        self.temp = tempfile.TemporaryDirectory()
        self.addCleanup(self.temp.cleanup)
        self.addCleanup(os.chdir, self.here)
        os.chdir(self.temp.name)
        git('init', '-q')
        git('config', 'user.name', 'Test')
        git('config', 'user.email', 'test@example.invalid')
        Path(BOOK).parent.mkdir(parents=True)

    def commit(self, text, lite=False):
        Path(BOOK).write_text(json.dumps({'pages': [text], 'lite': [0] if lite else []}))
        git('add', BOOK)
        git('commit', '-qm', f'test commit: {text!r}/{lite}')
        return git('rev-parse', 'HEAD')

    def check_hold(self, base, head, previous):
        with contextlib.redirect_stdout(io.StringIO()):
            return GATE.hold(base, head, previous)

    def test_existing_hold_survives_removed_lite_marker(self):
        published = self.commit('Reviewed original')
        baseline = self.commit('Earlier unreviewed OCR', lite=True)
        candidate = self.commit('New text without the lite marker')
        actual = self.check_hold(baseline, candidate, {BOOK: {0: published}})
        self.assertEqual(actual, {f'{BOOK}#0': published})
        self.assertEqual(json.loads(Path(BOOK).read_text()), {'pages': ['Reviewed original'], 'lite': []})

    def test_unrelated_reviewed_edit_is_not_held(self):
        baseline = self.commit('Reviewed original')
        candidate = self.commit('Normal revised text')
        self.assertEqual(self.check_hold(baseline, candidate, {}), {})
        self.assertEqual(json.loads(Path(BOOK).read_text())['pages'], ['Normal revised text'])

    def test_exact_reversion_to_published_original_can_clear_hold(self):
        published = self.commit('Reviewed original')
        baseline = self.commit('Earlier unreviewed OCR', lite=True)
        candidate = self.commit('Reviewed original')
        self.assertEqual(self.check_hold(baseline, candidate, {BOOK: {0: published}}), {})

    def gate_commit(self, gate, hidden=False, lvl=None):
        Path('data/text-gate.json').write_text(gate if isinstance(gate, str) else json.dumps({'keep': 65, **gate}))
        Path('data/catalog.json').write_text(json.dumps({'books': [{'id': 'test-book', 'hidden': hidden, 'lvl': lvl}]}))
        Path(BOOK).write_text(json.dumps({'pages': ['Corrected', 'Garbled'], 'lite': [1]}))
        git('add', '-A'); git('commit', '-qm', 'gate')
        return git('rev-parse', 'HEAD')

    def test_book_over_threshold_is_released_except_bad_pages(self):
        base = self.commit('Old OCR', lite=True)
        head = self.gate_commit({'open': {'test-book': 88.9}, 'pg': {'test-book': [2]}})
        self.assertEqual(self.check_hold(base, head, {BOOK: {0: None}}), {f'{BOOK}#1': None})
        self.assertEqual(json.loads(Path(BOOK).read_text())['pages'], ['Corrected', ''])

    def test_everything_else_stays_held(self):
        for gate, hidden in (({'b': {'test-book': 12}, 'open': {}}, False), ({'open': {'test-book': 90}}, True), ({'open': {'test-book': 60}}, False),
                             ({'open': {'test-book': 90}, 'keep': 10}, False), ({'b': {'test-book': 1}, 'open': {'test-book': 90}}, False), ({}, False), ('broken', False)):
            base = self.commit('Old OCR', lite=True)
            head = self.gate_commit(gate, hidden)
            self.assertEqual(self.check_hold(base, head, {BOOK: {0: None}}), {f'{BOOK}#0': None, f'{BOOK}#1': None}, gate)
            git('reset', '-q', '--hard')

    def test_owner_approved_level_is_released_below_threshold(self):
        base = self.commit('Old OCR', lite=True)
        head = self.gate_commit({'open': {'test-book': 20}}, lvl='ok')
        self.assertEqual(self.check_hold(base, head, {BOOK: {0: None}}), {})


if __name__ == '__main__':
    unittest.main()
