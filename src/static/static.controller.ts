import { Controller, Get, Param, Res } from '@nestjs/common';
import type { Response } from 'express';
import * as fs from 'fs';
import * as path from 'path';

@Controller()
export class StaticController {
  
  @Get('admin')
  serveAdminPanel(@Res() res: Response) {
    const filePath = path.resolve(process.cwd(), 'public', 'admin-panel.html');
    return res.sendFile(filePath);
  }

  @Get('admin-panel.html')
  serveAdminPanelHtml(@Res() res: Response) {
    const filePath = path.resolve(process.cwd(), 'public', 'admin-panel.html');
    return res.sendFile(filePath);
  }

  @Get('bidder')
  serveBidderInterface(@Res() res: Response) {
    const filePath = path.resolve(process.cwd(), 'bidder-interface.html');
    return res.sendFile(filePath);
  }

  @Get('test-client')
  serveTestClient(@Res() res: Response) {
    const filePath = path.resolve(process.cwd(), 'test-client.html');
    return res.sendFile(filePath);
  }
}
