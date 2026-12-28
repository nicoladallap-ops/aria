import json,glob,numpy as np,datetime as D
R=sorted((r for f in glob.glob('/tmp/sd/cede_*.json') for r in json.load(open(f))),key=lambda r:r[0]); t=lambda k:D.datetime.strptime(k,'%Y%m%d%H%M'); X=[]
def cuscini(r):
    out=[];i=0
    while i<len(r):
        if not r[i]: i+=1; continue
        j=i
        while j<len(r) and r[j]: j+=1
        if j-i>=16: out.append((i,j))
        i=j
    return out
for a in range(len(R)):
    for b in range(a+1,len(R)):
        dt=(t(R[b][0])-t(R[a][0])).total_seconds()/3600
        if not 1.4<=dt<=2.7: continue
        for p,(r1,r2) in enumerate(zip(R[a][1],R[b][1])):
            for i,j in cuscini(r1):
                D1=sum(x[1] for x in r1[i:j]); D2=sum(x[1] for x in r2[i:j] if x); ri=[x[0] for x in r1[i:j]]; L2=sum(1 for x in r2[i:j] if x)/(j-i)
                if D1/(j-i)<250: continue
                X.append((np.median(ri),D2/D1,L2,(t(R[a][0]).hour),np.mean(np.array(ri)<3),j-i,D1/(j-i),p,a))
        break
X=np.array(X); print('cuscini',len(X),'momenti',len(set(X[:,8]))); Y=X[:,1]<.67; Z=X[:,2]<.75
for a,b in((0,1),(1,2),(2,3),(3,4),(4,6),(6,10),(10,20),(20,1e4)):
    q=(X[:,0]>=a)&(X[:,0]<b)
    if q.sum()>3: print(f'Ri mediano {a}-{b}: n {q.sum()}  freddo dopo 2 ore {100*np.median(X[q,1]):.0f}%  calato oltre un terzo {100*Y[q].mean():.0f}%  piu corto di un quarto {100*Z[q].mean():.0f}%')
rng=np.random.default_rng(0)
for s in(1,1.5,2,3,4,5,6):
    c=X[:,0]<s; 
    if c.sum()<4: continue
    b=[]
    for _ in range(500):
        q=np.concatenate([np.where(X[:,8]==k)[0] for k in rng.choice(np.unique(X[:,8]),len(np.unique(X[:,8])))]); cc=X[q,0]<s
        if cc.any() and (~cc).any(): b.append(Y[q][cc].mean()-Y[q][~cc].mean())
    print(f'soglia {s}: cede {c.sum()} casi, cala {100*Y[c].mean():.0f}% contro {100*Y[~c].mean():.0f}% (differenza 95% tra {100*np.percentile(b,2.5):.0f} e {100*np.percentile(b,97.5):.0f}); si accorcia {100*Z[c].mean():.0f}% contro {100*Z[~c].mean():.0f}%')
