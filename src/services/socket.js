import { io } from 'socket.io-client';
import { Config } from '../config/Init';

let socketInstance = null;

export const getSocket = () => {
  if (!socketInstance) {
    const socketUrl = Config.socketurl || (typeof window !== 'undefined' ? `http://${window.location.hostname}:5001` : 'http://192.168.1.4:5001');
    socketInstance = io(socketUrl, {
      transports: ['websocket', 'polling'],
      autoConnect: true,
      reconnection: true,
      reconnectionAttempts: Infinity,
      reconnectionDelay: 1000
    });

    socketInstance.on('connect', () => {
      console.log('[Socket] Connected to real-time socket service at', socketUrl);
    });

    socketInstance.on('disconnect', (reason) => {
      console.log('[Socket] Disconnected:', reason);
    });
  }
  return socketInstance;
};

export default getSocket;
