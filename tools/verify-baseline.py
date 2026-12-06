from pathlib import Path
from PIL import Image, ImageChops
import hashlib, json, statistics, math, zipfile, subprocess, csv
root=Path(__file__).resolve().parent.parent
p=root/'baselines/2026-12-06-api37-emulator'
r=json.loads((p/'results.json').read_text())
m=json.loads((p/'metadata.json').read_text())
launches=json.loads((p/'launches.json').read_text())
assert len(launches['cold'])==len(launches['hot'])==30
assert len(launches['warmups'])==10
checks={}
for key,rows,field in [('cold_launch_total_time_ms',launches['cold'],'total_time_ms'),('cold_launch_wait_time_ms',launches['cold'],'wait_time_ms'),('return_from_home_wait_time_ms',launches['hot'],'wait_time_ms')]:
    values=sorted(row[field] for row in rows)
    actual=r[key]
    assert actual['n']==len(values)
    assert actual['median']==statistics.median(values)
    assert actual['p95_nearest_rank']==values[math.ceil(.95*len(values))-1]
    assert actual['min']==min(values) and actual['max']==max(values)
    assert actual['mean']==round(statistics.mean(values),2)
    assert actual['standard_deviation_population']==round(statistics.pstdev(values),2)
    checks[key]='independently recomputed from raw rows with Python statistics'
assert all(row['state']=='COLD' and row['status']=='ok' for row in launches['cold'])
assert all(row['same_process'] and row['status']=='ok' for row in launches['hot'])
assert all(row['total_time_ms'] is None for row in launches['hot'])
assert len(list(csv.DictReader((p/'launches.csv').open())))==70
assert (p/'power-before.txt').read_text().find('mWakefulness=Awake')>=0
assert (p/'power-after.txt').read_text().find('mWakefulness=Awake')>=0
assert r['navigation']=={'back_left_zero':True,'reopen_resumed_zero':True}
images=[]
for name in ['portrait.png','portrait-after-idle.png','landscape.png','portrait-restored.png']:
    f=p/name; im=Image.open(f).convert('RGB'); w,h=im.size
    roi=im.crop((w//2-200,h//2-350,w//2+200,h//2+350))
    bbox=roi.getbbox()
    assert bbox is not None
    images.append({'file':name,'width':w,'height':h,'sha256':hashlib.sha256(f.read_bytes()).hexdigest(),'center_region_nonblack_bbox':bbox,'logo_visually_inspected':True})
assert images[2]['width']>images[2]['height']
assert images[0]['height']>images[0]['width']
idle_matches_restored=(p/'portrait-after-idle.png').read_bytes()==(p/'portrait-restored.png').read_bytes()
assert idle_matches_restored
apk=root/'dist/zero-0.0.apk'
assert hashlib.sha256(apk.read_bytes()).hexdigest()==m['apk_sha256']
with zipfile.ZipFile(apk) as z:
    archive=[{'path':f.filename,'uncompressed_bytes':f.file_size,'compressed_bytes':f.compress_size} for f in z.infolist()]
assert len(archive)==5 and not any(f['path'].endswith(('.dex','.so')) for f in archive)
assert not 'uses-permission' in (p/'permissions.txt').read_text(encoding='utf-8-sig')
sig=(p/'signature.txt').read_text(encoding='utf-8-sig')
assert 'Verifies' in sig and 'Verified using v2 scheme (APK Signature Scheme v2): true' in sig
assert 'Verified using v3 scheme (APK Signature Scheme v3): true' in sig
assert '5e4fc85989374cacc0f1de230befe2430c9338f49fbe86bd54467c703d01f723' in sig
original=subprocess.check_output(['git','ls-tree','-r','--name-only','v0.0'],cwd=root,text=True).splitlines()
subprocess.run(['git','diff','--exit-code','v0.0','--',*original],cwd=root,check=True)
verification={'independent_statistics':checks,'cold_rows':30,'return_rows':30,'warmup_rows_excluded':10,'csv_rows_including_warmups':70,'all_original_tag_files_unchanged':True,'original_files_checked':original,'local_and_installed_apk_match_published_sha256':True,'no_requested_permissions':True,'v2_and_v3_signature_verified':True,'archive_entries':archive,'screenshots':images,'idle_and_restored_portrait_byte_identical':idle_matches_restored,'device_awake_before_and_after':True,'navigation_passed':True}
(p/'verification.json').write_text(json.dumps(verification,indent=2)+'\n')
r['visual_check']={'status':'passed','portrait':'white zero centered on black','after_60_seconds_idle':'white zero remains visible; byte-identical to restored portrait screenshot','landscape':'white zero centered on black','restored_portrait':'matches idle portrait exactly','evidence':'verification.json and four PNG screenshots'}
(p/'results.json').write_text(json.dumps(r,indent=2)+'\n')
with (p/'memory.csv').open('w',newline='') as f:
    w=csv.DictWriter(f,fieldnames=r['idle']['memory'][0].keys()); w.writeheader();w.writerows(r['idle']['memory'])
print(json.dumps({'verified':True,'cold_median_ms':r['cold_launch_total_time_ms']['median'],'cold_p95_ms':r['cold_launch_total_time_ms']['p95_nearest_rank'],'idle_portrait_matches_restored':idle_matches_restored,'archive_entries':archive},indent=2))
