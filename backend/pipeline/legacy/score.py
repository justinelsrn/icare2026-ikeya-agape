import pandas as pd, numpy as np, os, sys
b=pd.read_parquet('indicators_raw.parquet')
b.loc[b.mobility_difficulty_pct>100,'mobility_difficulty_pct']=np.nan
pov_path='poverty_2021.parquet'
if os.path.exists(pov_path):
    b=b.merge(pd.read_parquet(pov_path),on='code_old',how='left')
SENS=[c for c in ['poverty_incidence_2021','age_dependency','household_size','mobility_difficulty_pct','poor_walls_pct','poor_roofs_pct'] if c in b]
AC=['improved_sanitation_pct','improved_water_pct','ari_per_capita','own_source_share_pct']
def q5(s):  # national quintile 1..5, higher value -> higher class
    r=s.rank(pct=True,method='average'); return np.ceil(r*5).clip(1,5)
for c in SENS+AC: b[c+'_q']=q5(b[c])
b['sensitivity']=b[[c+'_q' for c in SENS]].mean(axis=1)
b['adaptive_capacity']=b[[c+'_q' for c in AC]].mean(axis=1)
b['vuln_raw']=(b.sensitivity+(6-b.adaptive_capacity))/2
b['vulnerability_class']=q5(b.vuln_raw)
b['sensitivity_class']=q5(b.sensitivity); b['adaptive_capacity_class']=q5(b.adaptive_capacity)
# ---- Metro Manila hazard, exposure, risk
hz=pd.read_csv('/mnt/project-files/data-processed/hazard_by_lgu_ncr.csv')
ex=pd.read_csv('/mnt/project-files/data-processed/exposure_ncr.csv')
def cls(p):  # fixed thresholds on % share, A: assumption
    return pd.cut(p,[-0.01,10,20,35,50,100.01],labels=[1,2,3,4,5]).astype(float)
hz['hazard_medhigh_pct']=hz.flood100_c2_pct+hz.flood100_c3_pct
hz['hazard_class']=cls(hz.hazard_medhigh_pct)
ex['exposed_medhigh_pct']=(ex.get('f100_pop_c2',0)+ex.get('f100_pop_c3',0))/ex['pop']*100
ex['exposure_class']=cls(ex.exposed_medhigh_pct)
n=hz[['adm3_pcode','hazard_medhigh_pct','hazard_class']].merge(ex[['adm3_pcode','exposed_medhigh_pct','exposure_class','pop','eld','kid']],on='adm3_pcode')
b=b.merge(n.rename(columns={'adm3_pcode':'bnd_pcode','pop':'meta_pop','eld':'meta_elderly','kid':'meta_under5'}),on='bnd_pcode',how='left')
# Manila: boundary code PH1303901 vs derived PH1303900
man=n[n.adm3_pcode=='PH1303901']
if len(man):
    i=b.index[b.code_old=='PH133900000']
    for c in ['hazard_medhigh_pct','hazard_class','exposed_medhigh_pct','exposure_class']: b.loc[i,c]=man[c].values[0]
    for c,src in [('meta_pop','pop'),('meta_elderly','eld'),('meta_under5','kid')]: b.loc[i,c]=man[src].values[0]
    b.loc[i,'bnd_pcode']='PH1303901'
ncr=b.Region.str.contains('NCR|National Capital',na=False)
b.loc[ncr,'vulnerability_class_within_region']=q5(b.loc[ncr,'vuln_raw'])
b['risk_raw']=(b.hazard_class*b.exposure_class*b.vulnerability_class)**(1/3)
b['risk_class']=b.risk_raw.round()
out=b.drop(columns=['k','pk'])
out.to_parquet('/mnt/project-files/data-processed/vulnerability_by_lgu.parquet'); out.to_csv('/mnt/project-files/data-processed/vulnerability_by_lgu.csv',index=False)
print('indicators',SENS,AC)
print(b.vulnerability_class.value_counts().sort_index().to_dict())
print(b[b.risk_class.notna()][['name','hazard_medhigh_pct','hazard_class','exposed_medhigh_pct','exposure_class','vulnerability_class','risk_class']].round(1).to_string())
