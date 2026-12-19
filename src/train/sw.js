import { addPlugins, precacheAndRoute } from 'workbox-precaching'
import { RangeRequestsPlugin } from 'workbox-range-requests'

// Safari may request a byte range even for a short Clip.
addPlugins([new RangeRequestsPlugin()])
precacheAndRoute(self.__WB_MANIFEST)
self.addEventListener('activate', (event) => event.waitUntil(self.clients.claim()))
