importScripts('https://www.gstatic.com/firebasejs/10.8.0/firebase-app-compat.js');
importScripts('https://www.gstatic.com/firebasejs/10.8.0/firebase-messaging-compat.js');

const firebaseConfig = {
  apiKey: "AIzaSyD5FVAdADvFglsL_HiqoYM-t1OOJgbQ78U",
  authDomain: "mindcare-hub21.firebaseapp.com",
  projectId: "mindcare-hub21",
  storageBucket: "mindcare-hub21.firebasestorage.app",
  messagingSenderId: "651352970380",
  appId: "1:651352970380:web:3372193876bbcae13d57a9",
  measurementId: "G-2W1SKYVCGP"
};

firebase.initializeApp(firebaseConfig);
const messaging = firebase.messaging();

messaging.onBackgroundMessage((payload) => {
  const notificationTitle = payload.notification.title || 'MindCare Alert';
  const notificationOptions = {
    body: payload.notification.body,
    icon: '/logo.png',
    badge: '/logo.png'
  };

  self.registration.showNotification(notificationTitle, notificationOptions);
});