// Simple RPC to create a new match (not strictly necessary - Nakama can create matches via matchCreate).
function rpcCreateMatch(context, logger, nk, payload) {
  // For demo purposes, create an empty match with the registered match module
  return nk.matchCreate('tic_tac_toe_match', {}, 2, 2).then(function(res) {
    return JSON.stringify({ match_id: res });
  });
}
nk.registerRpc('rpc_create_match', rpcCreateMatch);
