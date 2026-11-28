import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  ParseIntPipe,
  Post,
  UploadedFiles,
  UseInterceptors,
} from '@nestjs/common';
import { FilesService } from './files.service';
import { Paginate, type PaginateQuery } from 'nestjs-paginate';
import { FilesInterceptor } from '@nestjs/platform-express';
import {
  filterImage,
  getMultipleFileOptions,
} from 'src/common/utils/file.utils';
import { FileDto } from './dto/file.dto';
import { MAX_FILE_SIZE, MAX_FILES_COUNT } from './constant/files.constant';
import { Permissions } from 'src/common/decorator/permissions.decorator';
import { ACTION, RESSOURCE } from 'src/modules/identity/auth/types/auth.types';
import { ENTITES_TYPES } from './types/files.types';

@Controller('files')
export class FilesController {
  constructor(private readonly filesService: FilesService) {}

  @Permissions([{ resource: RESSOURCE.file, actions: [ACTION.read] }])
  @Get('urls')
  async getFilesUrls(@Body() dto: FileDto) {
    return await this.filesService.getFilesUrls(dto.file_ids);
  }

  @Permissions([{ resource: RESSOURCE.file, actions: [ACTION.read] }])
  @Get()
  async getFiles(@Paginate() query: PaginateQuery) {
    return await this.filesService.getFiles(query);
  }

  @Permissions([{ resource: RESSOURCE.file, actions: [ACTION.read] }])
  @Get(':id')
  async getFileById(@Param('id', ParseIntPipe) id: number) {
    return await this.filesService.getFileById(id);
  }

  @Permissions([{ resource: RESSOURCE.file, actions: [ACTION.create] }])
  @Post('upload')
  @UseInterceptors(
    FilesInterceptor('files', MAX_FILES_COUNT, {
      fileFilter: filterImage,
      limits: { fileSize: MAX_FILE_SIZE },
    }),
  )
  async uploadFiles(@UploadedFiles() files: Express.Multer.File[]) {
    const filesOptions = getMultipleFileOptions(
      files,
      'admin/uploads',
      ENTITES_TYPES.CONTENT,
      'general',
    );

    return await this.filesService.createFilesWithUrls(filesOptions);
  }

  @Permissions([{ resource: RESSOURCE.file, actions: [ACTION.delete] }])
  @Delete()
  async deleteFiles(@Body() dto: FileDto) {
    return await this.filesService.deleteFilesByIds(dto.file_ids);
  }
}
