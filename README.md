# Potion & Blade

Potion & Blade is a browser-based falling-block duel. Pick a fighter and play through **The Last Ember**, a six-chapter campaign against computer opponents.

## Run locally

Open `index.html` in a browser. The game runs without a build step or dependencies.

## Controls

| Key | Action |
| --- | --- |
| Left and right arrows | Move the piece |
| Up arrow | Cycle the three blocks |
| Down arrow | Lower the piece |
| Space | Drop the piece |
| P | Pause or resume |

The on-screen controls also work with touch. Use **Sound** to enable audio.

## How to play

Match three or more blocks in a row, column, or diagonal. Potions heal, while swords, arrows, and your fighter’s elemental blocks deal damage. Larger matches and cascades increase their effects. Win a duel by reducing the opponent to zero HP or outlasting their board.

Win all six duels to unlock an untimed finale. One final Fire match lights the valley’s six hearths.

Each chapter has an optional feat. Earned feats are saved locally when browser storage is available.

## Online Duel

Run the server with Node.js 20 or newer.

```sh
npm ci
npm start
```

Open the game at `http://localhost:8080` and select **Online duel**. Enter a username to create or join a private room. The creator shares the invite and can choose the match background in the lobby. Both players choose a fighter and select **Ready**. The room host can change the background between rounds. After a duel, the room shows the winner and updates the room’s wins score. Both can ready up again and change fighters before the rematch.

For players on different devices, run the server on a host both can reach. Set `HOST=0.0.0.0` and, for HTTPS hosting, set `PUBLIC_ORIGIN` to the exact public origin and forward WebSocket upgrades at `/duel` through the reverse proxy. Invite links use the server address from the browser. A localhost invite works only on the host computer. Serve both the game files and WebSocket endpoint from the same origin.

Both players can pick any of the eight fighters and see the same combat animations as the campaign. Both players receive the same piece sequence, with the elemental blocks adapted to their fighters. The server settles matches and damage. Online duels use the same board layout, cascade pacing, and elemental special timings as the campaign. Iron Warden, Rime Golem, and Veil Moth still bring their signature board hazards. A disconnected player has 20 seconds to rejoin. Rooms and match state are held in memory for the lifetime of the server process.

After choosing **Leave room**, select **Rejoin room** or reopen the invite in the same browser tab to return to your seat. Leaving during a live duel forfeits the round. Your fighter and room score carry over when you return. Reserved seats expire with the room after 30 minutes of inactivity.

## Production deployment

The Mac mini runs one Node process under launchd at `127.0.0.1:8080`. Its Cloudflare tunnel serves [Potion & Blade](https://potion-and-blade.hailq.space/) and forwards WebSockets at `/duel`. The launch agents start when `hailq` signs in. Restarting the game interrupts active rooms.

Push to `main` or run the deployment workflow manually on `main`. GitHub Actions tests the game, connects over SSH using `MAC_DEPLOY_KEY` and the Cloudflare Access service token in `CF_ACCESS_CLIENT_ID` and `CF_ACCESS_CLIENT_SECRET`, then checks a public two-player duel.

The dedicated SSH key runs `scripts/deploy-mac.sh` installed at `~/.ssh/potion-deploy` on the Mac. The script checks the requested commit against GitHub's current `main`, tests a fresh checkout and restarts the game. It keeps the previous checkout beside the live directory and restores it if the local health check fails. Update the installed copy through the administrator SSH connection when changing the deployment script.
