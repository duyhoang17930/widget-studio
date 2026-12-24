async function start(rate, size) {
  try {
    const stream = await navigator.mediaDevices.getDisplayMedia({ video: { width: 16, height: 16, frameRate: 1 }, audio: true });
    const [track] = stream.getAudioTracks();
    if (!track) throw new Error("no audio track");
    // Only the sound is wanted. Muting the video keeps it from costing anything.
    for (const video of stream.getVideoTracks()) video.enabled = false;
    track.onended = () => send("ended");
    const context = new AudioContext({ sampleRate: rate });
    const analyser = new AnalyserNode(context, { fftSize: size });
    context.createMediaStreamSource(new MediaStream([track])).connect(analyser);
    const samples = new Float32Array(size);
    setInterval(() => { analyser.getFloatTimeDomainData(samples); send(samples); }, 33);
  } catch (error) { send(String(error)); }
}
