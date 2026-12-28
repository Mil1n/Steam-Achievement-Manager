import unittest, io, types
from datetime import date
import stat
import gaming_diary as diary

class Diary(unittest.TestCase):
    def test_manual_stats(self):
        rows=diary.parse_csv(io.StringIO("date,game,minutes,notes\n2026-01-02,A,35,<tag>\n2026-01-03,A,25,good\n2026-01-04,B,60,ok\n"))
        selected,totals=diary.summarize(rows,date(2026,1,1),date(2026,1,3))
        self.assertEqual(totals,[("A",60,2)])
        html=diary.render(rows)
        self.assertIn("2 h 0 min",html)
        self.assertIn("&lt;tag&gt;",html)
        self.assertNotIn("<tag>",html)
    def test_invalid_csv(self):
        for text in ["date,game,minutes,notes\n2026-01-02,A,-1,n\n","date,game,minutes,notes\n2026-01-02,A,5,n,extra\n","game,minutes\nA,2\n"]:
            with self.assertRaises(ValueError):
                diary.parse_csv(io.StringIO(text))

if __name__=='__main__':
    unittest.main()
