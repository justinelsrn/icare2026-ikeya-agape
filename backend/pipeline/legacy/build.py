import pandas as pd, numpy as np, re, sys, os
V='/mnt/user-data/uploads/hazard/Vulnerability/'
B='/mnt/project-files/icare2026-ikeya-project/data/LGF/'
def old_to_bnd(c):  # 'PH012801000' -> 'PH0102801'
    c=str(c); return 'PH'+c[2:4]+'0'+c[4:6]+c[6:8] if c.startswith('PH') and len(c)==11 else None
# ---- master list + population
lk=pd.read_excel(V+'2020-cph-sex_age-group-popn-mun_admin3-new-pcode.xlsx',sheet_name='muncode lookup',dtype=str)
lk=lk[lk['Mun_Code'].str.startswith('PH',na=False)].copy()
base=lk[['10-digit PSGC','Region','Province','Mun_City','Mun_Code','Geographic Level','City Class','Income\nClassification']].rename(columns={'10-digit PSGC':'psgc10','Mun_City':'name','Mun_Code':'code_old','Geographic Level':'level','City Class':'city_class','Income\nClassification':'income_class'})
pm=pd.read_excel(V+'2020-cph-sex_age-group-popn-mun_admin3-new-pcode.xlsx',sheet_name='PopnMun')
base=base.merge(pm[['MunCode','TotalPopn']].rename(columns={'MunCode':'code_old','TotalPopn':'pop2020'}),on='code_old',how='left')
# ---- S2 age dependency
a=pd.read_excel(V+'2020-cph-sex_age-group-popn-mun_admin3-new-pcode.xlsx',sheet_name='AgeGroup')
young=['0 - 4','5 - 9','10 - 14']; old=['65 - 69','70 - 74','75 - 79','80 years and over']
g=a.groupby('Muncode')
dep=pd.DataFrame({'young':a[a.Age_Group.isin(young)].groupby('Muncode')['Popn Total'].sum(),
 'old':a[a.Age_Group.isin(old)].groupby('Muncode')['Popn Total'].sum(),
 'all':g['Popn Total'].sum(), 'u5':a[a.Age_Group=='0 - 4'].groupby('Muncode')['Popn Total'].sum()})
dep['age_dependency']=(dep.young+dep.old)/(dep['all']-dep.young-dep.old)*100
dep['pop5plus']=dep['all']-dep.u5
base=base.merge(dep[['age_dependency','pop5plus']],left_on='code_old',right_index=True,how='left')
# ---- S3 mobility difficulty (moderate+severe, walking/climbing)
d=pd.read_excel(V+'hh-functional-difficulty-severity-age-group-mun-census2020.xlsx')
d['Disability']=d['Disability'].astype(str).str.strip()
dd=d[(d.Disability=='Walking or climbing steps')&(d.Sex=='Both Sexes')&(d.Status.isin(['Moderate','Severe']))]
# Source repeats the wrong MunCode_Old for ~120 towns (e.g. all of Misamis Oriental), so join on code only
# where the code belongs to one town; otherwise fall back to normalized province + town name.
def _n(x):
    x=str(x).upper().replace('Ñ','N'); x=re.sub(r'\(.*?\)','',x); x=re.sub(r'\bCITY OF\b|\bCITY\b','',x); return re.sub(r'[^A-Z0-9]','',x)
MOB='Household Population 5 Years Old and Over with Functional Difficulty'
uniq=dd.groupby('MunCode_Old')['Mun'].nunique(); good=uniq[uniq==1].index
mob=dd[dd.MunCode_Old.isin(good)].groupby('MunCode_Old')[MOB].sum().rename('mobility_n')
base=base.merge(mob,left_on='code_old',right_index=True,how='left')
dd=dd.assign(k=dd.Mun.map(_n),pk=dd.Province.map(_n))
byname=dd.groupby(['pk','k'])[MOB].sum()
miss=base.mobility_n.isna()
keys=list(zip(base.loc[miss,'Province'].map(_n),base.loc[miss,'name'].map(_n)))
base.loc[miss,'mobility_n']=[byname.get(k,np.nan) for k in keys]
print('mobility matched',base.mobility_n.notna().sum(),'of',len(base),file=sys.stderr)
base['mobility_difficulty_pct']=base.mobility_n/base.pop5plus*100
# ---- S4/S5 walls, roofs
m=pd.read_excel(V+'housing_roof_wall_census2020.xlsx',sheet_name='Mun')
wallcol='Construction Materials of the Outer Walls'
print('WALL CATS',m[wallcol].unique().tolist(),file=sys.stderr)
tot=m[(m[wallcol]=='Total')&m.Mun_Code_Old.notna()].groupby('Mun_Code_Old').sum(numeric_only=True)
poor_wall_pat=re.compile(r'bamboo|sawali|cogon|nipa|makeshift|salvaged|improvised',re.I)
pw=m[m[wallcol].astype(str).str.contains(poor_wall_pat)].groupby('Mun_Code_Old')['Total Occupied Housing Units'].sum()
roofc=[c for c in m.columns if re.search(r'Cogon|Makeshift',c)]
base=base.merge(pd.DataFrame({'units':tot['Total Occupied Housing Units'],'poor_wall_n':pw,'poor_roof_n':tot[roofc].sum(axis=1)}),left_on='code_old',right_index=True,how='left')
base['poor_walls_pct']=base.poor_wall_n/base.units*100
base['poor_roofs_pct']=base.poor_roof_n/base.units*100
# ---- AC1 sanitation, AC2 water
t=pd.read_excel(V+'hh-toilet-facility-admin3-census2020.xlsx')
imp_t=['Flush to piped sewer system','Flush to septic tank','Flush to pit latrine','Ventilated improved latrine','Pit latrine with slab','Composting toilet']
t['improved_sanitation_pct']=t[imp_t].sum(axis=1)/t['Total Number of Households']*100
t['households']=t['Total Number of Households']
base=base.merge(t[['MunCode_old','improved_sanitation_pct','households']].rename(columns={'MunCode_old':'code_old'}),on='code_old',how='left')
w=pd.read_excel(V+'hh-drinking-water-source-admin3-census2020.xlsx')
totw=[c for c in w.columns if c.startswith('Total Number')][0]
unimp=['Unprotected Well','Unprotected Spring','Surface Watera','Others']
w['improved_water_pct']=(1-w[unimp].sum(axis=1)/w[totw])*100
base=base.merge(w[['MunCode_Old','improved_water_pct']].rename(columns={'MunCode_Old':'code_old'}),on='code_old',how='left')
base['household_size']=base.pop2020/base.households
# ---- BLGF fiscal capacity (2024)
def norm(s):
    s=str(s).upper(); s=re.sub(r'\(.*?\)','',s); s=s.replace('Ñ','N')
    s=re.sub(r'\bCITY OF\b|\bCITY\b','',s)
    s=re.sub(r'\bSTO\.?\s','SANTO ',s); s=re.sub(r'\bGEN\.?\s','GENERAL ',s); s=re.sub(r'\bPRES\.?\s','PRESIDENT ',s)
    s=re.sub(r'[^A-Z0-9]','',s)
    return {'BALIUAG':'BALIWAG','PILILLA':'PILILIA','ROSELLERLIM':'ROSELLERTLIM','OZAMIZ':'OZAMIS'}.get(s,s)
ari=pd.read_parquet(B+'ARI/lgu_ari_2009_2025.parquet')
ari=ari[(ari.fiscal_year==2024)&(ari['LGU TYPE'].isin(['City','Municipality']))].copy()
ARI='ANNUAL REGULAR INCOME (ARI) | TOTAL OTHER SHARES FROM NATIONAL TAX COLLECTION'
lsrc=[c for c in ari.columns if c.startswith('LOCALLY SOURCED REVENUE (LSR) | TOTAL') ]
ari['lsr']=ari[lsrc].bfill(axis=1).iloc[:,0]
ari['k']=ari['LGU NAME'].map(norm); ari['pk']=ari['PROVINCE'].map(norm)
base['k']=base['name'].map(norm); base['pk']=base['Province'].map(norm)
mm=base.merge(ari[['k','pk',ARI,'lsr']],on=['k','pk'],how='left')
miss=mm[ARI].isna()
alt=base[miss.values].drop(columns=['pk']).merge(ari.drop_duplicates('k')[['k',ARI,'lsr']],on='k',how='left')  # name-only fallback
mm.loc[miss.values,[ARI,'lsr']]=alt[[ARI,'lsr']].values
print('BLGF match',mm[ARI].notna().mean(),file=sys.stderr)
base=mm
base['ari_per_capita']=base[ARI]/base.pop2020
base['own_source_share_pct']=base.lsr/base[ARI]*100
# ---- S1 poverty (optional file)
pov=[f for f in os.listdir(V) if 'SAE' in f.upper()]
if pov:
    print('POVERTY FILE',pov,file=sys.stderr)
base['bnd_pcode']=base.code_old.map(old_to_bnd)
base.to_parquet('/home/user/work/vuln/indicators_raw.parquet')
print(base.describe().T.round(2).to_string())
print(base[base.Region.str.contains('NCR|National Capital',na=False)][['name','age_dependency','mobility_difficulty_pct','poor_walls_pct','poor_roofs_pct','improved_sanitation_pct','improved_water_pct','ari_per_capita','own_source_share_pct']].round(1).to_string())
