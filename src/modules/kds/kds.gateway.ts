import {
  WebSocketGateway,
  WebSocketServer,
  OnGatewayConnection,
} from '@nestjs/websockets';
import { Server, Socket } from 'socket.io';

@WebSocketGateway({
  cors: { origin: '*' },
  namespace: '/kds',
})
export class KdsGateway implements OnGatewayConnection {
  @WebSocketServer()
  server: Server;

  handleConnection(client: Socket) {
    client.emit('connected', { message: 'KDS connected' });
  }

  notifyTicketsChanged() {
    // Ticket data must go through the authenticated and licensed HTTP endpoint.
    this.server?.emit('tickets-changed');
  }
}
