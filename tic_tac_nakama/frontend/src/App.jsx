import React, {useState, useEffect, useRef} from 'react';
import {Client, Socket} from '@heroiclabs/nakama-js';

const NAKAMA_HOST = import.meta.env.VITE_NAKAMA_HOST || '127.0.0.1';
const NAKAMA_PORT = parseInt(import.meta.env.VITE_NAKAMA_PORT || '7350');
const USE_SSL = false;

function cellLabel(v) { return v || ''; }

export default function App() {
  const [username, setUsername] = useState('');
  const [client, setClient] = useState(null);
  const [socket, setSocket] = useState(null);
  const [connected, setConnected] = useState(false);
  const [matchId, setMatchId] = useState(null);
  const [board, setBoard] = useState(Array(9).fill(null));
  const [status, setStatus] = useState('idle');
  const [sessionId, setSessionId] = useState(null);
  const handlersRef = useRef({});

  useEffect(() => {
    const c = new Client('defaultkey', NAKAMA_HOST, NAKAMA_PORT, USE_SSL);
    setClient(c);
  }, []);

  async function login() {
    if (!client) return;
    const uname = username || ('guest_' + Math.floor(Math.random()*1000));
    const resp = await client.authenticateDevice(uname + Date.now(), true);
    setSessionId(resp.token);
    // create socket
    const s = new Socket(client);
    await s.connect(resp.token);
    s.onmatchdata = (data) => {
      // JSON string in data.data
      try {
        const payload = JSON.parse(data.data);
        if (payload.type === 'update') {
          setBoard(payload.board);
          setStatus(payload.status || status);
        } else if (payload.type === 'error') {
          alert('Error: ' + payload.error);
        }
      } catch(e) { console.warn(e); }
    };
    s.onmatchpresence = (state, presences) => {
      // handle presence joins/leaves
    };
    setSocket(s);
    setConnected(true);
  }

  async function quickMatch() {
    if (!socket) return;
    setStatus('finding');
    // use matchmaker to find or create a match using the "tic_tac_toe_match" module
    const mm = {
      min_count: 2,
      max_count: 2,
      query: 'match.tic_tac_toe_match',
      string_properties: {}
    };
    const result = await socket.matchmakerv2(mm);
    // Nakama returns match info; join the match
    if (result && result.match_id) {
      setMatchId(result.match_id);
      // join via socket.connectMatch
      await socket.joinMatch(result.match_id);
      setStatus('playing');
    } else {
      alert('No match found yet.');
    }
  }

  async function createRoom() {
    // create a new match by calling the server to create match (Nakama can create matches via matchCreate)
    const res = await client.rpc('rpc_create_match', {});
    // For simplicity we'll use quickMatch in this sample
    quickMatch();
  }

  function renderCell(i) {
    return (
      <button className="cell" onClick={() => makeMove(i)}>
        {cellLabel(board[i])}
      </button>
    );
  }

  async function makeMove(i) {
    if (!socket || !matchId) return;
    // send JSON string to match
    const payload = JSON.stringify({ action: 'move', index: i });
    await socket.sendMatchMessage(matchId, 1, payload);
  }

  return (
    <div className="app">
      <header>
        <h1>Tic-Tac-Toe (Nakama)</h1>
      </header>
      <main>
        {!connected ? (
          <div className="login">
            <input placeholder="username" value={username} onChange={e => setUsername(e.target.value)} />
            <button onClick={login}>Login (Guest)</button>
          </div>
        ) : (
          <div className="lobby">
            <div className="controls">
              <button onClick={quickMatch}>Quick Match</button>
            </div>
            <div className="board">
              {Array.from({length:9}).map((_,i) => <div key={i} className="cellWrap">{renderCell(i)}</div>)}
            </div>
            <div className="status">
              <p>Status: {status}</p>
              <p>Match: {matchId || '-'}</p>
            </div>
          </div>
        )}
      </main>
      <footer>
        <small>Mobile-first responsive UI — sample implementation.</small>
      </footer>
    </div>
  );
}
