// sse-connection-registry.service.ts
import { Injectable, MessageEvent } from '@nestjs/common';
import { Observable, Subject } from 'rxjs';
import { finalize } from 'rxjs/operators';

@Injectable()
export class SseConnectionRegistry {
  private readonly connections = new Map<number, Set<Subject<MessageEvent>>>();

  createUserStream(user_id: number): Observable<MessageEvent> {
    const subject = new Subject<MessageEvent>();

    const userConnections =
      this.connections.get(user_id) ?? new Set<Subject<MessageEvent>>();
    userConnections.add(subject);
    this.connections.set(user_id, userConnections);

    return subject.asObservable().pipe(
      finalize(() => {
        const current = this.connections.get(user_id);
        if (!current) return;
        current.delete(subject);
        if (current.size === 0) this.connections.delete(user_id);
      }),
    );
  }

  emitToUser(user_id: number, event: MessageEvent): void {
    const userConnections = this.connections.get(user_id);
    if (!userConnections?.size) return;
    for (const conn of userConnections) conn.next(event);
  }

  hasUserConnections(user_id: number): boolean {
    return (this.connections.get(user_id)?.size ?? 0) > 0;
  }

  getActiveUserIds(): number[] {
    return [...this.connections.keys()];
  }
}
