"""
WebSocket connection manager for real-time data streaming.
"""

from typing import Dict, Set, List, Any
import json
import structlog

logger = structlog.get_logger()

class WebSocketManager:
    """Manages WebSocket connections and subscriptions."""
    
    def __init__(self):
        self.active_connections: Dict[str, Any] = {}
        self.socketio_connections: Dict[str, Any] = {}  # Socket.IO connections
        self.subscriptions: Dict[str, Set[str]] = {}  # client_id -> set of symbols
    
    async def connect(self, websocket, client_id: str):
        """Connect a new WebSocket client."""
        try:
            await websocket.accept()
            self.active_connections[client_id] = websocket
            self.subscriptions[client_id] = set()
            logger.info(f"WebSocket client connected: {client_id}")
        except Exception as e:
            logger.error(f"Failed to connect WebSocket client {client_id}: {e}")
    
    async def disconnect(self, client_id: str):
        """Disconnect a WebSocket client."""
        try:
            if client_id in self.active_connections:
                del self.active_connections[client_id]
            if client_id in self.subscriptions:
                del self.subscriptions[client_id]
            logger.info(f"WebSocket client disconnected: {client_id}")
        except Exception as e:
            logger.error(f"Error disconnecting WebSocket client {client_id}: {e}")
    
    async def subscribe_to_symbol(self, client_id: str, symbol: str):
        """Subscribe a client to symbol updates."""
        if client_id in self.subscriptions:
            self.subscriptions[client_id].add(symbol)
            logger.info(f"Client {client_id} subscribed to {symbol}")
    
    async def unsubscribe_from_symbol(self, client_id: str, symbol: str):
        """Unsubscribe a client from symbol updates."""
        if client_id in self.subscriptions:
            self.subscriptions[client_id].discard(symbol)
            logger.info(f"Client {client_id} unsubscribed from {symbol}")
    
    async def send_personal_message(self, message: str, client_id: str):
        """Send a message to a specific client."""
        if client_id in self.active_connections:
            try:
                websocket = self.active_connections[client_id]
                await websocket.send_text(message)
            except Exception as e:
                logger.error(f"Failed to send message to {client_id}: {e}")
                await self.disconnect(client_id)
    
    async def broadcast_to_symbol_subscribers(self, symbol: str, data: dict):
        """Broadcast data to all clients subscribed to a symbol."""
        message = json.dumps(data)
        for client_id, symbols in self.subscriptions.items():
            if symbol in symbols:
                await self.send_personal_message(message, client_id)
    
    async def broadcast_to_all(self, data: dict):
        """Broadcast data to all connected clients."""
        message = json.dumps(data)
        disconnected_clients = []
        
        for client_id in self.active_connections:
            try:
                websocket = self.active_connections[client_id]
                await websocket.send_text(message)
            except Exception as e:
                logger.error(f"Failed to broadcast to {client_id}: {e}")
                disconnected_clients.append(client_id)
        
        # Clean up disconnected clients
        for client_id in disconnected_clients:
            await self.disconnect(client_id)
    
    async def connect_socketio(self, sid: str):
        """Connect a Socket.IO client."""
        try:
            self.socketio_connections[sid] = True
            self.subscriptions[sid] = set()
            logger.info(f"Socket.IO client connected: {sid}")
        except Exception as e:
            logger.error(f"Failed to connect Socket.IO client {sid}: {e}")
    
    async def disconnect_socketio(self, sid: str):
        """Disconnect a Socket.IO client."""
        try:
            if sid in self.socketio_connections:
                del self.socketio_connections[sid]
            if sid in self.subscriptions:
                del self.subscriptions[sid]
            logger.info(f"Socket.IO client disconnected: {sid}")
        except Exception as e:
            logger.error(f"Error disconnecting Socket.IO client {sid}: {e}")