
import React, { useEffect, useRef, useState } from 'react';

export default function App() {
  const localVideo = useRef();
  const remoteVideo = useRef();
  const wsRef = useRef();
  const pcRef = useRef();
  const [chat, setChat] = useState([]);
  const [msg, setMsg] = useState("");

  const roomId = new URLSearchParams(window.location.search).get("room") 
              || Math.random().toString(36).substring(2,8);

  useEffect(() => {
    wsRef.current = new WebSocket("ws://localhost:8080");

    wsRef.current.onopen = () => {
      wsRef.current.send(JSON.stringify({ type: "join", roomId }));
    };

    wsRef.current.onmessage = async (event) => {
      const data = JSON.parse(event.data);
      if (data.type === "ready") startWebRTC(true);
      if (data.type === "offer") {
        await pcRef.current.setRemoteDescription(data.sdp);
        const ans = await pcRef.current.createAnswer();
        await pcRef.current.setLocalDescription(ans);
        wsRef.current.send(JSON.stringify({ type: "answer", roomId, sdp: ans }));
      }
      if (data.type === "answer") {
        await pcRef.current.setRemoteDescription(data.sdp);
      }
      if (data.type === "ice") {
        try { await pcRef.current.addIceCandidate(data.candidate); } catch {}
      }
      if (data.type === "chat") {
        setChat(c => [...c, { remote: true, text: data.message }]);
      }
    };

    navigator.mediaDevices.getUserMedia({ video: true, audio: true }).then(stream => {
      localVideo.current.srcObject = stream;
    });

  }, []);

  async function startWebRTC(isCaller) {
    pcRef.current = new RTCPeerConnection();

    localVideo.current.srcObject.getTracks().forEach(t => 
      pcRef.current.addTrack(t, localVideo.current.srcObject)
    );

    pcRef.current.ontrack = (e) => {
      remoteVideo.current.srcObject = e.streams[0];
    };

    pcRef.current.onicecandidate = (e) => {
      if (e.candidate) {
        wsRef.current.send(JSON.stringify({ type: "ice", roomId, candidate: e.candidate }));
      }
    };

    if (isCaller) {
      const offer = await pcRef.current.createOffer();
      await pcRef.current.setLocalDescription(offer);
      wsRef.current.send(JSON.stringify({ type: "offer", roomId, sdp: offer }));
    }
  }

  const sendChat = () => {
    wsRef.current.send(JSON.stringify({ type: "chat", roomId, message: msg }));
    setChat(c => [...c, { remote: false, text: msg }]);
    setMsg("");
  };

  return (
    <div style={{ padding: 20 }}>
      <h2>Room: {roomId}</h2>

      <div style={{ display: "flex", gap: 20 }}>
        <video ref={localVideo} autoPlay muted style={{ width: "45%" }}></video>
        <video ref={remoteVideo} autoPlay style={{ width: "45%" }}></video>
      </div>

      <div style={{ marginTop: 20 }}>
        <div style={{ border: "1px solid gray", height: 150, overflowY: "auto", padding: 10 }}>
          {chat.map((c,i) => (
            <div key={i} style={{ textAlign: c.remote ? "left" : "right" }}>
              {c.text}
            </div>
          ))}
        </div>
        <input value={msg} onChange={e=>setMsg(e.target.value)} />
        <button onClick={sendChat}>Send</button>
      </div>

      <p>Share this link: {window.location.origin + "?room=" + roomId}</p>
    </div>
  );
}
