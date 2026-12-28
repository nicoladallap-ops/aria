# con la nebbia al suolo, dov'e' il punto piu' freddo dei primi 600 m? radiosondaggi IGRA
import json,numpy as np,collections
N={'ITM00016144':'San Pietro Capofiume','ITM00016064':'Novara Cameri','ITM00016080':'Milano Linate','ITM00016045':'Rivolto','ITM00016044':'Udine','ITM00016113':'Cuneo'}
def prof(l):
    # [p Pa, gph, T*10, RH*10, dpdp*10, dir, spd, tipo]; quote idrostatiche dal suolo
    l=[x for x in l if x[2]>-900 and x[2]<600]; 
    l=sorted(l,key=lambda x:-x[0]); 
    if len(l)<3: return None
    # comincia dal livello del suolo (tipo x1)
    s=[i for i,x in enumerate(l) if x[7]%10==1]; 
    if not s: return None
    l=l[s[0]:]; p=np.array([x[0] for x in l],float); T=np.array([x[2]/10 for x in l]); dp=np.array([x[4]/10 if x[4]>-900 else (np.nan if x[3]<-900 else None) for x in l],object)
    td=[]; 
    for x,t in zip(l,T):
        if -1<x[4]<600: td.append(t-x[4]/10)
        elif 0<x[3]<=1000: u=max(1,x[3]/10); g=np.log(u/100)+17.67*t/(243.5+t); td.append(243.5*g/(17.67-g))
        else: td.append(np.nan)
    td=np.array(td,float); z=np.zeros(len(p)); 
    for i in range(1,len(p)): z[i]=z[i-1]+29.27*((T[i]+T[i-1])/2+273.15)*np.log(p[i-1]/p[i])
    return z,T,td,l[0][6]
ris=[]
for st,n in N.items():
    R=json.load(open(f'/tmp/sd/marg/uscita/palloni2/{st}.json')); q=0
    for k,l in R:
        h=int(k[8:10]); 
        if h not in(0,1,2,3,4,5,6,23,22): continue
        f=prof(l); 
        if not f: continue
        z,T,td,v=f; m=z<=650
        if m.sum()<3 or z[m].max()<250 or not np.isfinite(td[0]): continue
        z,T,td=z[m],T[m],td[m]; dep=T-td
        if dep[0]>.6: continue           # nebbia (o quasi): aria satura al suolo
        # cima dello strato saturo che parte dal suolo: dove il deficit supera 1 grado
        i=1
        while i<len(z) and np.isfinite(dep[i]) and dep[i]<=1.0: i+=1
        if i>=len(z): top=z[-1]; aperto=True
        else:
            aperto=False; a,b=dep[i-1],dep[i] if np.isfinite(dep[i]) else 3; top=z[i-1]+(z[i]-z[i-1])*max(0,min(1,(1.0-a)/max(.05,b-a)))
        j=int(np.argmin(T)); ris.append((n,k,top,z[j],T[0]-T[j],T[0],len(z),aperto,v)); q+=1
    print(n,'notti con aria satura al suolo',q)
r=np.array([(x[2],x[3],x[4],x[7]) for x in ris],float); top,zm,d,ap=r.T; print('in tutto',len(r))
print('spessore dello strato saturo: n, quante volte il punto piu freddo sta in quota e non al suolo, sua quota mediana, quanto e piu freddo del suolo')
for a,b in((0,15),(15,40),(40,80),(80,130),(130,200),(200,300),(300,450),(450,700)):
    m=(top>=a)&(top<b)&(ap==0); 
    if m.sum()<15: print(a,b,m.sum()); continue
    su=m&(zm>5); print(f'{a:3}-{b:3} m: n {m.sum():4d}  in quota {100*su.sum()/m.sum():.0f}%  quota {np.median(zm[su]) if su.any() else 0:.0f} m  piu freddo del suolo di {np.median(d[su]) if su.any() else 0:.1f} (media su tutti {d[m].mean():.2f})  rapporto quota/cima {np.median(zm[su]/top[su]) if su.any() else 0:.2f}')
print('=== solo dentro la nebbia e appena sopra (fino a 1,2 volte la cima)')
E=[]
for st,n in N.items():
    R=json.load(open(f'/tmp/sd/marg/uscita/palloni2/{st}.json'))
    for k,l in R:
        h=int(k[8:10])
        if h not in(0,1,2,3,4,5,6,22,23): continue
        f=prof(l)
        if not f: continue
        z,T,td,v=f; m=z<=900
        if m.sum()<3 or z[m].max()<250 or not np.isfinite(td[0]): continue
        z,T,td=z[m],T[m],td[m]; dep=T-td
        if dep[0]>.6: continue
        i=1
        while i<len(z) and np.isfinite(dep[i]) and dep[i]<=1.0: i+=1
        if i>=len(z): continue
        a=dep[i-1]; b=dep[i] if np.isfinite(dep[i]) else 3; top=z[i-1]+(z[i]-z[i-1])*max(0,min(1,(1.0-a)/max(.05,b-a))); q=z<=1.2*top; zz=np.append(z[q],top); TT=np.append(T[q],np.interp(top,z,T)); j=int(np.argmin(TT)); inv=np.interp(min(z[-1],top+100),z,T)-np.interp(top,z,T)
        E.append((top,zz[j],T[0]-TT[j],T[0]-np.interp(top,z,T),inv,v,n,k,int(k[:4]),len(z), np.interp(25,z,T)-T[0]))
A=np.array([(e[0],e[1],e[2],e[3],e[4],e[5],e[8],e[9],e[10]) for e in E],float); print('casi',len(A))
for a,b in((5,25),(25,50),(50,80),(80,120),(120,170),(170,250),(250,400),(400,800)):
    m=(A[:,0]>=a)&(A[:,0]<b); 
    if m.sum()<15: print(a,b,m.sum()); continue
    su=m&(A[:,1]>5)&(A[:,2]>=.2); print(f'{a:3}-{b:3} m: n {m.sum():4d}  il piu freddo e in alto (almeno 0,2 gradi) {100*su.sum()/m.sum():.0f}%  a che altezza {np.median(A[su,1]/A[su,0]) if su.any() else 0:.2f} della cima, di quanto {np.median(A[su,2]) if su.any() else 0:.1f}   | cima meno suolo {-A[m,3].mean():+.2f}  | inversione nei 100 m sopra {np.median(A[m,4]):+.1f} | T a 25 m meno suolo {A[m,8].mean():+.2f}')
m=A[:,6]>=2016; print('dal 2016, livelli fitti:',m.sum())
for a,b in((5,50),(50,100),(100,200),(200,400),(400,800)):
    q=m&(A[:,0]>=a)&(A[:,0]<b); su=q&(A[:,1]>5)&(A[:,2]>=.2)
    if q.sum()>=10: print(f'  {a}-{b}: n {q.sum()} in alto {100*su.sum()/q.sum():.0f}% di {np.median(A[su,2]) if su.any() else 0:.1f}  T a 25 m {A[q,8].mean():+.2f}')
