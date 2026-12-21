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

## Publish at potion-and-blade.hailq.space

1. Deploy this release to a single always-on Node web service with HTTPS and WebSocket support. Use Node 24, install with `npm ci --omit=dev` and start with `npm start`. Alternatively build the included Dockerfile. Use one process and one replica because rooms live in memory. Deployments interrupt active games.
2. Set `HOST=0.0.0.0` and `PUBLIC_ORIGIN=https://potion-and-blade.hailq.space` without a trailing slash. Use the host's assigned PORT or 8080. Configure the health check at `/` and forward WebSocket upgrades at `/duel`.
3. Add potion-and-blade.hailq.space as a custom domain on the service. In Cloudflare DNS add only the potion-and-blade record using the service's assigned CNAME target or IP address. Start with DNS only. Keep the existing root redirect and bartender records intact. Complete any domain verification requested by the service and wait for its TLS certificate.
4. From a local checkout with dependencies installed run `npm test -- https://potion-and-blade.hailq.space`. This creates a temporary two-player match. Then open the campaign and try an invite on another device. If the hostname changes, update PUBLIC_ORIGIN and the test URL together.

Render tracks `main` in `hailq/potion-and-blade`. Run `npm test` before pushing and check the deployed commit in Render afterward. For rollback redeploy the previous working release. On first launch remove only the new potion-and-blade record if the service fails verification.
