# Poverty incidence among population, 2021 (PSA).
# 1) Municipal/city Small Area Estimates 2021 (poverty_nohuc.xlsx, sheet 2018-2021_NoHUC), joined on 6-digit PSGC.
# 2) HUCs, Pateros, Isabela City, Cotabato City are not in the SAE: use PSA official 2021 estimate
#    for that city (poverty_huc.xlsx, Table 2a), same survey base and same population measure.
import openpyxl, pandas as pd, re, unicodedata, sys
V=sys.argv[1] if len(sys.argv)>1 else '/mnt/user-data/uploads/hazard/Vulnerability/'
wb=openpyxl.load_workbook(V+'poverty_nohuc.xlsx',read_only=True)
rows=[r for r in wb['2018-2021_NoHUC'].iter_rows(values_only=True) if isinstance(r[0],(int,float))]
s=pd.DataFrame([(str(int(r[0])).zfill(6),r[4],r[6]) for r in rows],columns=['k','pov','cv'])
wb=openpyxl.load_workbook(V+'poverty_huc.xlsx',read_only=True)
t=[(re.sub(r'\s+[a-z0-9]/.*$','',r[0].strip()).strip(),r[4],r[6]) for r in wb['tab2a'].iter_rows(values_only=True)
   if isinstance(r[0],str) and len(r)>6 and isinstance(r[4],(int,float))]
def norm(x):
    x=unicodedata.normalize('NFKD',str(x)).encode('ascii','ignore').decode().lower()
    x=re.sub(r'\(.*?\)','',x); x=re.sub(r'\bcity of\b|\bcity\b','',x); return re.sub(r'[^a-z]','',x)
t=pd.DataFrame(t,columns=['name','pov','cv']); t=t[~t.name.str.contains('w/o')]
t['nk']=t.name.map(norm); t=t.drop_duplicates('nk',keep='last').set_index('nk')
b=pd.read_parquet('/home/user/work/vuln/indicators_raw.parquet')[['code_old','name','Province','city_class']]
b['k']=b.code_old.str[2:8]
o=b.merge(s,on='k',how='left'); o['poverty_source']=o.pov.notna().map({True:'SAE 2021',False:None})
special={'City of Isabela':'Isabela City','City of Cotabato':'Cotabato City'}
for i,r in o[o.pov.isna()].iterrows():
    if r['name'] in special: hit=t[t.name==special[r['name']]]   # name collides with a province
    else: nk=norm(r['name']); hit=t.loc[[nk]] if nk in t.index else None
    if hit is not None and len(hit): o.loc[i,['pov','cv']]=hit[['pov','cv']].values[0]; o.loc[i,'poverty_source']='PSA official 2021 (city)'
o=o.rename(columns={'pov':'poverty_incidence_2021','cv':'poverty_cv_2021'})
print(o.poverty_source.value_counts(dropna=False).to_dict())
print(o[o.poverty_source!='SAE 2021'][['name','poverty_incidence_2021','poverty_cv_2021']].round(1).to_string())
o[['code_old','poverty_incidence_2021','poverty_cv_2021','poverty_source']].to_parquet('/home/user/work/vuln/poverty_2021.parquet')
