# whoosh curto gerado por código: ruído filtrado que sobe de 300 Hz a ~3,5 kHz e cresce até o ponto da transição,
# depois some em ~80 ms (não cobre a sílaba seguinte). Saída estéreo 48 kHz float, pico no índice PRE.
import numpy as np, wave
SR=48000; PRE=0.38; POS=0.10
def gera(seed=3):
    n=int((PRE+POS)*SR); rng=np.random.default_rng(seed)
    t=np.arange(n)/SR
    out=np.zeros((n,2))
    N=1024; H=256; win=np.hanning(N); freqs=np.fft.rfftfreq(N,1/SR)
    for ch in range(2):
        x=rng.standard_normal(n+N); y=np.zeros(n+N); wsum=np.zeros(n+N)
        for i in range(0,n,H):
            tc=min((i+N/2)/SR,PRE)/PRE           # 0→1 até a transição
            fc=300*(3500/300)**(tc**1.3)
            m=np.exp(-0.5*(np.log2(np.maximum(freqs,1)/fc)/0.7)**2)
            X=np.fft.rfft(x[i:i+N]*win); y[i:i+N]+=np.fft.irfft(X*m)*win; wsum[i:i+N]+=win**2
        out[:,ch]=(y/np.maximum(wsum,1e-3))[:n]
    env=np.where(t<PRE,(t/PRE)**2.2,np.exp(-(t-PRE)/0.025))
    pan=np.clip(t/(PRE+POS),0,1)                 # passa da esquerda para a direita
    out[:,0]*=env*(1.15-0.3*pan); out[:,1]*=env*(0.85+0.3*pan)
    return out/np.sqrt((out[int(PRE*SR)-2400:int(PRE*SR)]**2).mean())  # RMS ~1 nos últimos 50 ms antes do pico
