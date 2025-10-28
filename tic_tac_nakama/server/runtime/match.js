// Nakama JavaScript runtime match handler for Tic-Tac-Toe
// Drop this file into the Nakama modules directory (mounted by docker-compose).

var nk = require("nakama-runtime");

function newState() {
  return {
    board: Array(9).fill(null),
    players: {}, // session_id -> {userId, username, symbol}
    order: [], // session ids in join order, used to pick X and O
    turnSession: null,
    status: "waiting", // waiting | playing | finished
    winner: null,
    createdAt: Date.now()
  };
}

function checkWinner(board) {
  var lines = [
    [0,1,2],[3,4,5],[6,7,8],
    [0,3,6],[1,4,7],[2,5,8],
    [0,4,8],[2,4,6]
  ];
  for (var i=0;i<lines.length;i++) {
    var [a,b,c] = lines[i];
    if (board[a] && board[a] === board[b] && board[b] === board[c]) {
      return board[a];
    }
  }
  if (board.every(x => x !== null)) return "draw";
  return null;
}

function matchInit(context, params) {
  // params may include custom options like timed mode
  return {
    state: JSON.stringify(newState()),
    tickRate: 0 // no automatic ticks
  };
}

function matchJoin(context, dispatcher, tick, stateJson) {
  var state = JSON.parse(stateJson);
  // allow up to 2 players
  if (Object.keys(state.players).length >= 2) {
    return { state: stateJson, accept: false };
  }
  // accept
  return { state: stateJson, accept: true };
}

function matchJoinAttempt(context, dispatcher, tick, stateJson, presence, meta) {
  // Allow anonymous join; meta may hold username
  return {state: stateJson, accept: true};
}

function matchJoinAccepted(context, dispatcher, tick, stateJson, presences) {
  var state = JSON.parse(stateJson);
  presences.forEach(function(p) {
    // generate username from user_id if not present
    var username = (p.username) ? p.username : ("guest_" + p.presenceId);
    state.players[p.sessionId] = { userId: p.userId, username: username, symbol: null, sessionId: p.sessionId };
    state.order.push(p.sessionId);
  });
  // assign symbols when two players present
  if (Object.keys(state.players).length === 2 && state.status === "waiting") {
    var a = state.order[0], b = state.order[1];
    state.players[a].symbol = "X";
    state.players[b].symbol = "O";
    state.turnSession = state.order[0];
    state.status = "playing";
  }
  return { state: JSON.stringify(state) };
}

function matchLeave(context, dispatcher, tick, stateJson, presences) {
  var state = JSON.parse(stateJson);
  presences.forEach(function(p) {
    delete state.players[p.sessionId];
    var idx = state.order.indexOf(p.sessionId);
    if (idx !== -1) state.order.splice(idx,1);
    if (state.turnSession === p.sessionId) state.turnSession = state.order[0] || null;
  });
  // if a player left during playing, mark finished and winner = other
  if (state.status === "playing" && Object.keys(state.players).length < 2) {
    state.status = "finished";
    state.winner = Object.keys(state.players).length === 1 ? Object.values(state.players)[0].symbol : null;
  }
  return { state: JSON.stringify(state) };
}

function matchLoop(context, dispatcher, tick, stateJson) {
  // no periodic actions required for classic tic-tac-toe
  return { state: stateJson };
}

function matchTerminate(context, dispatcher, tick, stateJson) {
  return { state: stateJson };
}

// Handle incoming client messages (JSON string): {action: "move", index: 4}
function matchHandleState(context, dispatcher, tick, stateJson, presence, data) {
  var state = JSON.parse(stateJson);
  try {
    var msg = JSON.parse(data);
  } catch (e) {
    dispatcher.logger("invalid message: " + data);
    return { state: stateJson };
  }
  if (msg.action === "move") {
    var index = msg.index;
    // Validate turn and bounds
    if (state.status !== "playing") {
      dispatcher.broadcastMessage(1, JSON.stringify({ type: "error", error: "Game not in playing state" }));
      return { state: stateJson };
    }
    if (presence.sessionId !== state.turnSession) {
      dispatcher.sendMessage(presence.sessionId, 1, JSON.stringify({ type: "error", error: "Not your turn" }));
      return { state: stateJson };
    }
    if (index < 0 || index > 8 || state.board[index] !== null) {
      dispatcher.sendMessage(presence.sessionId, 1, JSON.stringify({ type: "error", error: "Invalid move" }));
      return { state: stateJson };
    }
    // Apply move
    var symbol = state.players[presence.sessionId].symbol;
    state.board[index] = symbol;
    // Check winner
    var result = checkWinner(state.board);
    if (result) {
      state.status = "finished";
      state.winner = result === "draw" ? "draw" : result;
      // Broadcast final state
      dispatcher.broadcastMessage(1, JSON.stringify({ type: "update", board: state.board, status: state.status, winner: state.winner }));
    } else {
      // Switch turn
      state.turnSession = state.order.find(s => s !== state.turnSession);
      dispatcher.broadcastMessage(1, JSON.stringify({ type: "update", board: state.board, status: state.status, turnSession: state.turnSession }));
    }
    return { state: JSON.stringify(state) };
  }
  return { state: stateJson };
}

nk.registerMatch(
  "tic_tac_toe_match",
  {
    matchInit: matchInit,
    matchJoinAttempt: matchJoinAttempt,
    matchJoin: matchJoin,
    matchJoinAccepted: matchJoinAccepted,
    matchLeave: matchLeave,
    matchLoop: matchLoop,
    matchTerminate: matchTerminate,
    matchHandleState: matchHandleState
  }
);

// Example RPC to record a win (very small demonstration)
function rpcRecordWin(context, logger, nk, payload) {
  var data = JSON.parse(payload || "{}");
  var userId = data.userId;
  var result = data.result; // "win" or "loss" or "draw"
  // For demo, store in a simple storage object using nk.storageWrite
  var key = "leaderboard:" + userId;
  var record = { userId: userId, wins: 0, losses: 0, draws: 0, updatedAt: Date.now() };
  // read existing
  return nk.storageSlice(null, [ {collection: "leaderboard", key: userId} ]).then(function(res) {
    if (res && res[0]) {
      record = res[0].value;
    }
    if (result === "win") record.wins = (record.wins||0) + 1;
    if (result === "loss") record.losses = (record.losses||0) + 1;
    if (result === "draw") record.draws = (record.draws||0) + 1;
    record.updatedAt = Date.now();
    return nk.storageWrite([ {collection: "leaderboard", key: userId, value: record } ]).then(function() {
      return JSON.stringify({ success: true, record: record });
    });
  });
}

nk.registerRpc("record_win", rpcRecordWin);
