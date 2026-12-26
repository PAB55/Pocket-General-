"""Static exact-source and synthetic fail-closed tests. No game/browser calls."""
import csv,gzip,hashlib,json,sys,tempfile,unittest
from pathlib import Path
import generate_roster_dimensions as gen

SOURCE=Path(sys.argv.pop(1))
SIDECAR=Path(__file__).resolve().parents[1]/'data/rosters/2026-listed-dimensions.json'
ROSTER=Path(sys.argv.pop(1))
class Test(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.pack=gen.build(SOURCE,ROSTER)
        cls.live=json.loads(ROSTER.read_text())['teams']
        with gzip.open(SOURCE,'rt',encoding='utf-8') as f:
            cls.raw=list(csv.DictReader(f))
    def test_exact_source_join(self):
        # Independently locate actual source row for every target identity.
        keyed={}
        for r in self.raw:
            if r['season']=='2026' and r['gsis_id']:
                self.assertNotIn(r['gsis_id'],keyed)
                keyed[r['gsis_id']]=r
        count=0; flagged=0
        for team,rows in self.live.items():
            for p in rows:
                d=self.pack['players'][team+':'+p['id']]
                r=keyed[p['id']]
                s_team='LAR' if r['team']=='LA' else r['team']
                if s_team!=team:
                    self.assertEqual(d,{'flags':['sourceTeamMismatch']})
                    continue
                self.assertEqual(d['listedHeightIn'],int(r['height']))
                self.assertEqual(d['listedWeightLb'],int(r['weight']))
                self.assertEqual(d['sourceWeek'],int(r['week']))
                self.assertEqual(d['sourceStatus'],r['status'])
                if p['name']!=r['full_name']:
                    flagged+=1;self.assertIn('sourceNameMismatch',d['flags'])
                else:self.assertNotIn('sourceNameMismatch',d.get('flags',[]))
                count+=1
        self.assertEqual((count,flagged),(1461,11))
    def test_exact_target_coverage(self):
        keys={team+':'+p['id'] for team,rows in self.live.items() for p in rows}
        self.assertEqual(keys,set(self.pack['players']))
        self.assertEqual(len(keys),1462)
        self.assertEqual(self.pack['counts'],{'pairedListedDimensions':1461,'sourceNameMismatch':11,'sourceTeamMismatch':1,'unavailablePair':1})
        self.assertEqual(self.pack['players']['CHI:00-0039071'],{'flags':['sourceTeamMismatch']})
    def test_units_and_provenance(self):
        p=self.pack
        self.assertEqual(p['source']['sha256Gzip'],hashlib.sha256(SOURCE.read_bytes()).hexdigest())
        self.assertEqual(p['targetRoster']['sha256'],hashlib.sha256(ROSTER.read_bytes()).hexdigest())
        self.assertEqual((p['source']['heightUnit'],p['source']['weightUnit']),('inches','pounds'))
    def test_serialization_exact(self):
        self.assertEqual(SIDECAR.read_text(),json.dumps(gen.build(SOURCE,ROSTER),sort_keys=True,separators=(',',':'))+'\n')
    def test_no_gameplay_fields_or_unneeded_personal_data(self):
        allowed={'listedHeightIn','listedWeightLb','flags','sourceWeek','sourceStatus'}
        for d in self.pack['players'].values():
            self.assertTrue(set(d)<=allowed)
            self.assertEqual('listedHeightIn' in d,'listedWeightLb' in d)
    def fixture(self,**changes):
        r={'season':'2026','gsis_id':'TEST','team':'LA','height':'74','weight':'213','full_name':'Test Name','week':'16','status':'ACT'}
        r.update(changes)
        return r
    def match(self,rows,team='LAR',name='Test Name'):
        return gen.match_dimensions(gen.index_rows(rows),team,{'id':'TEST','name':name})
    def test_alias_and_no_fallback_name_join(self):
        self.assertEqual(self.match([self.fixture()])['listedHeightIn'],74)
        self.assertEqual(self.match([self.fixture(gsis_id='OTHER')]),{'flags':['missingSourceId']})
    def test_duplicate_and_transfer_fail_closed(self):
        self.assertEqual(self.match([self.fixture(),self.fixture()]),{'flags':['ambiguousSourceId']})
        self.assertEqual(self.match([self.fixture(team='BUF')]),{'flags':['sourceTeamMismatch']})
    def test_out_of_season_fails_closed(self):
        self.assertEqual(self.match([self.fixture(season='2025')]),{'flags':['missingSourceId']})
    def test_unknown_dimensions_never_zero_or_partial(self):
        for v in ('','0','-3','72.5','NA','７４'):
            d=self.match([self.fixture(height=v)])
            self.assertNotIn('listedHeightIn',d); self.assertNotIn('listedWeightLb',d)
            self.assertIn('missingOrInvalidHeight',d['flags'])
    def test_name_mismatch_flag_and_values(self):
        d=self.match([self.fixture()],name='Different Name')
        self.assertEqual(d['flags'],['sourceNameMismatch'])
        self.assertEqual(d['listedWeightLb'],213)
    def test_changed_source_or_roster_rejected(self):
        with tempfile.TemporaryDirectory() as tmp:
            altered=Path(tmp)/'changed'
            altered.write_bytes(ROSTER.read_bytes()+b' ')
            with self.assertRaisesRegex(ValueError,'hash mismatch'):gen.build(SOURCE,altered)
            altered.write_bytes(SOURCE.read_bytes()+b' ')
            with self.assertRaisesRegex(ValueError,'hash mismatch'):gen.build(altered,ROSTER)
if __name__=='__main__':unittest.main(verbosity=2)
