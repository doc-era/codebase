import { Injectable, LoggerService, Scope } from '@nestjs/common';

interface LogContext {
  requestId?: string;
  userId?: string;
  method?: string;
  url?: string;
  statusCode?: number;
  responseTime?: number;
  [key: string]: any;
}

@Injectable({ scope: Scope.TRANSIENT })
export class CustomLoggerService implements LoggerService {
  private context?: string;

  setContext(context: string) {
    this.context = context;
  }

  log(message: string, context?: LogContext) {
    this.printMessage('LOG', message, context);
  }

  error(message: string, trace?: string, context?: LogContext) {
    this.printMessage('ERROR', message, context, trace);
  }

  warn(message: string, context?: LogContext) {
    this.printMessage('WARN', message, context);
  }

  debug(message: string, context?: LogContext) {
    if (process.env.NODE_ENV === 'development') {
      this.printMessage('DEBUG', message, context);
    }
  }

  verbose(message: string, context?: LogContext) {
    if (process.env.NODE_ENV === 'development') {
      this.printMessage('VERBOSE', message, context);
    }
  }

  private printMessage(
    level: string,
    message: string,
    context?: LogContext,
    trace?: string,
  ) {
    const timestamp = new Date().toISOString();
    const ctx = this.context || context?.requestId || 'Application';

    const logObject = {
      timestamp,
      level,
      context: ctx,
      message,
      ...context,
    };

    if (trace) {
      logObject['trace'] = trace;
    }

    // In production, output JSON for log aggregation tools
    if (process.env.NODE_ENV === 'production') {
      console.log(JSON.stringify(logObject));
    } else {
      // In development, use colored, readable format
      const color = this.getColorForLevel(level);
      console.log(
        `${color}[${timestamp}] [${level}] [${ctx}]${this.resetColor} ${message}`,
        context ? JSON.stringify(context, null, 2) : '',
      );
      if (trace) {
        console.log(`${this.redColor}${trace}${this.resetColor}`);
      }
    }
  }

  private getColorForLevel(level: string): string {
    const colors = {
      LOG: '\x1b[32m', // Green
      ERROR: '\x1b[31m', // Red
      WARN: '\x1b[33m', // Yellow
      DEBUG: '\x1b[36m', // Cyan
      VERBOSE: '\x1b[35m', // Magenta
    };
    return colors[level] || '';
  }

  private resetColor = '\x1b[0m';
  private redColor = '\x1b[31m';
}
