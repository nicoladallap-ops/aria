# margine orizzontale: temperatura delle stazioni di pianura secondo la distanza dal bordo della nebbia vista dal satellite
import json,numpy as np,collections
from scipy.ndimage import distance_transform_edt, binary_opening, uniform_filter
Z=np.load('/tmp/sd/marg/uscita/margini/immagini.npz'); D=json.load(open('/tmp/sd/marg/uscita/margini/stazioni.json')); ST=D['st']; R=D['letture']; ser=D['serene']; bb=Z['bb']; DX,DY=float(Z['dx']),float(Z['dy']); T=[k[4:] for k in Z.files if k.startswith('neb_')]
print(len(T),'immagini', Z['neb_'+T[0]].shape, 'stazioni per istante',np.median([len(R[t]) for t in T]))
H,W=Z['neb_'+T[0]].shape[:2]; kmx=DX*78.8; kmy=DY*111.2
S=[(k,*v) for k,v in ST.items()]; piano=[s for s in S if 0<s[4]<260 and 44.75<s[2]<46.05]; print('stazioni sotto 260 m',len(piano))
# solito di ogni stazione nelle notti serene e calme: scarto dalla mediana di pianura (6,5 gradi per km)
def scarti(t):
    L=[(s[0],R[t][s[0]]['T']+.0065*s[4]) for s in piano if s[0] in R.get(t,{}) and 'T' in R[t][s[0]]]; m=np.median([x[1] for x in L]) if len(L)>30 else np.nan; return {k:v-m for k,v in L}
sol=collections.defaultdict(list); [sol[k].append(v) for t in ser for k,v in scarti(t).items()]; sol={k:np.median(v) for k,v in sol.items() if len(v)>=5}; print('stazioni con il solito',len(sol),'notti serene',len(ser))
righe=[]
for t in T:
    n=Z['neb_'+t].astype(float); ir=Z['ir_'+t].astype(float) if 'ir_'+t in Z.files else None
    if ir is None or n.sum()==0: continue
    temp=26.85-ir*100/255; n38=n[:,:,1]; n12=n[:,:,0]
    neb=(n38>100)&(temp>-14); alte=(n12<78)&(temp<-8)|(temp<-16); neb=binary_opening(neb,np.ones((2,2)))
    if neb.mean()<.01: continue
    dentro=distance_transform_edt(neb,sampling=(kmy,kmx)); fuori=distance_transform_edt(~neb,sampling=(kmy,kmx)); dist=np.where(neb,dentro,-fuori); sc=scarti(t)
    for s in piano:
        if s[0] not in sc: continue
        i=int((s[3]-bb[0])/DX); j=int((s[2]-bb[1])/DY)
        if not(3<=i<W-3 and 3<=j<H-3) or alte[j-1:j+2,i-1:i+2].any(): continue
        r=R[t][s[0]]; righe.append((t,s[0],dist[j,i],sc[s[0]],sc[s[0]]-sol.get(s[0],np.nan),r.get('U',np.nan),r.get('V',np.nan),s[4],r['T']))
A=np.array([x[2:] for x in righe],float); t=np.array([x[0] for x in righe]); print('coppie',len(A),'istanti',len(set(t)),'notti',len({x[:10] for x in t}))
B=[(-60,-25),(-25,-12),(-12,-6),(-6,-2.5),(-2.5,0),(0,2.5),(2.5,6),(6,12),(12,25),(25,60)]
print('distanza dal bordo (km, + dentro la nebbia): n, scarto T a pari quota, scarto tolto il solito, UR, vento')
notti=np.array([x[:10] for x in t]); un=np.unique(notti); rng=np.random.default_rng(0)
for a,b in B:
    m=(A[:,0]>=a)&(A[:,0]<b); 
    if m.sum()<20: continue
    # media per notte e poi tra le notti, per non contare dieci volte la stessa
    pn=[np.nanmean(A[m&(notti==u),1]) for u in un if (m&(notti==u)).sum()>=3]; pn2=[np.nanmean(A[m&(notti==u),2]) for u in un if (m&(notti==u)&np.isfinite(A[:,2])).sum()>=3]
    print(f'{a:4}..{b:4}: n {m.sum():4d} notti {len(pn):2d}  {np.mean(pn):+.2f} ±{1.96*np.std(pn)/np.sqrt(len(pn)):.2f}   {np.mean(pn2):+.2f} ±{1.96*np.std(pn2)/np.sqrt(len(pn2)):.2f}   UR {np.nanmedian(A[m,3]):.0f}  vento {np.nanmedian(A[m,4]):.1f}')
np.save('/tmp/sd/marg_righe.npy',A)
import pickle; pickle.dump((righe,ST),open('/tmp/sd/marg_righe.pkl','wb'))
print('=== confronti notte per notte (scarto a pari quota / tolto il solito)')
def notte(m,c): return {u:np.nanmean(A[m&(notti==u),c]) for u in un if (m&(notti==u)&np.isfinite(A[:,c])).sum()>=3}
marg=(A[:,0]>=-6)&(A[:,0]<4); dentro=A[:,0]>=12; fuori=A[:,0]<-15
for c,n in((1,'a pari quota'),(2,'tolto il solito')):
    a=notte(marg,c); b=notte(dentro,c); f=notte(fuori,c)
    for nome,o in(('dentro la nebbia (oltre 12 km)',b),('fuori (oltre 15 km)',f)):
        k=[u for u in a if u in o]; d=np.array([a[u]-o[u] for u in k]); print(n,'margine meno',nome,'%+.2f ±%.2f'%(d.mean(),1.96*d.std()/np.sqrt(len(d))),'notti',len(d),'margine piu freddo in',(d<0).sum())
# le piu fredde: il 10% piu freddo di ogni istante quanto spesso sta a meno di 6 km dal bordo?
for c,n in((1,'a pari quota'),(2,'tolto il solito')):
    v=[];w=[];z=[];zz=[]
    for u in np.unique(t):
        m=(t==u)&np.isfinite(A[:,c]); 
        if m.sum()<25: continue
        x=A[m]; o=np.argsort(x[:,c])[:max(3,int(.1*m.sum()))]; vic=np.abs(x[:,0])<6; v.append(vic[o].mean()); w.append(vic.mean())
    v,w=np.array(v),np.array(w); print(n,'il 10%% piu freddo sta entro 6 km dal bordo %.0f%%, tutte le stazioni %.0f%% (istanti %d); rapporto %.2f; piu del caso in %d su %d'%(100*v.mean(),100*w.mean(),len(v),v.mean()/w.mean(),(v>w).sum(),len(v)))
print('per notte, tolto il solito: margine / dentro / fuori'); 
a,b,f=notte(marg,2),notte(dentro,2),notte(fuori,2)
for u in un: print(u,*(f'{x.get(u,np.nan):+.1f}' for x in(a,b,f)))
