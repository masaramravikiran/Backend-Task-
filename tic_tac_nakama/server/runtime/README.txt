Place match.js and any RPC files in the modules directory. Nakama will load them at startup.
In docker-compose.yml we mount ./server/runtime into /nakama/data/modules for convenience.
