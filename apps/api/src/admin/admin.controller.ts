import {
  Controller,
  Get,
  Post,
  Patch,
  Delete,
  Param,
  Body,
  Query,
  Request,
  UseGuards,
} from '@nestjs/common';
import { Role } from '@prisma/client';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { RolesGuard } from '../auth/guards/roles.guard';
import { SuperAdminBoundaryGuard } from '../auth/guards/super-admin-boundary.guard';
import { Roles } from '../auth/decorators/roles.decorator';
import { AdminUsersService } from './admin-users.service';
import { AdminContentService } from './admin-content.service';
import { AdminAnalyticsService } from './admin-analytics.service';
import { AdminRetentionService } from './admin-retention.service';
import { AdminGamificationService } from './admin-gamification.service';
import { AdminExamsService } from './admin-exams.service';
import { CourseGeneratorService } from './course-generator.service';
import { UpdateRoleDto } from './dto/update-role.dto';
import { GenerateCourseDto } from './dto/generate-course.dto';
import { CreateModuleDto } from './dto/create-module.dto';
import { UpdateModuleDto } from './dto/update-module.dto';
import { CreateLessonDto } from './dto/create-lesson.dto';
import { UpdateLessonDto } from './dto/update-lesson.dto';
import { CreateQuestionDto, UpdateQuestionDto } from './dto/create-question.dto';
import { GenerateModuleDto } from './dto/generate-module.dto';
import { GenerateLessonDto } from './dto/generate-lesson.dto';
import { GenerateQuestionDto } from './dto/generate-question.dto';
import { CreateAdminUserDto } from './dto/create-admin-user.dto';
import { UpdateAdminUserDto } from './dto/update-admin-user.dto';
import { ResetPasswordDto } from './dto/reset-password.dto';
import { AnalyticsQueryDto } from './dto/analytics-query.dto';
import { CreateChallengeDto } from './dto/create-challenge.dto';
import { UpdateChallengeDto } from './dto/update-challenge.dto';
import { CreateExamQuestionDto, UpdateExamQuestionDto } from './dto/create-exam-question.dto';
import { GenerateExamQuestionsDto } from './dto/generate-exam-questions.dto';
import { IssueCertificateDto } from './dto/issue-certificate.dto';
import { EnrollUserDto } from './dto/enroll-user.dto';
import { ImportCourseDto } from './dto/import-course.dto';
import { ImportExamQuestionsDto } from './dto/import-exam-questions.dto';
import { CertificatesService } from '../certificates/certificates.service';
import { AcademyGuard } from '../auth/guards/academy.guard';
import { RequireAcademyGuard, SameAcademyUserGuard } from '../auth/guards/academy-scope.guards';
import { CurrentAcademy } from '../auth/decorators/current-academy.decorator';

@Controller('admin')
@UseGuards(JwtAuthGuard, RolesGuard, AcademyGuard, RequireAcademyGuard)
@Roles(Role.ADMIN)
export class AdminController {
  constructor(
    private readonly adminUsersService: AdminUsersService,
    private readonly adminContentService: AdminContentService,
    private readonly adminAnalyticsService: AdminAnalyticsService,
    private readonly adminRetentionService: AdminRetentionService,
    private readonly adminGamificationService: AdminGamificationService,
    private readonly adminExamsService: AdminExamsService,
    private readonly courseGeneratorService: CourseGeneratorService,
    private readonly certificatesService: CertificatesService,
  ) {}

  @Get('users')
  getUsers(
    @CurrentAcademy() academyId: string | null,
    @Query('page') page = '1',
    @Query('limit') limit = '20',
    @Query('search') search?: string,
    @Query('role') role?: Role,
  ) {
    return this.adminUsersService.getUsers(academyId, {
      page: parseInt(page, 10),
      limit: parseInt(limit, 10),
      search,
      role,
    });
  }

  @Patch('users/:id/role')
  @UseGuards(SuperAdminBoundaryGuard, SameAcademyUserGuard)
  updateRole(@Param('id') id: string, @Body() dto: UpdateRoleDto) {
    return this.adminUsersService.updateRole(id, dto.role);
  }

  @Post('users')
  @UseGuards(SuperAdminBoundaryGuard)
  createUser(@Body() dto: CreateAdminUserDto, @CurrentAcademy() academyId: string | null) {
    return this.adminUsersService.createUser(dto, academyId);
  }

  @Patch('users/:id')
  @UseGuards(SuperAdminBoundaryGuard, SameAcademyUserGuard)
  updateUser(@Param('id') id: string, @Body() dto: UpdateAdminUserDto) {
    return this.adminUsersService.updateUser(id, dto);
  }

  @Delete('users/:id')
  @UseGuards(SuperAdminBoundaryGuard, SameAcademyUserGuard)
  deleteUser(@Param('id') id: string) {
    return this.adminUsersService.deleteUser(id);
  }

  @Patch('users/:id/password')
  @UseGuards(SuperAdminBoundaryGuard, SameAcademyUserGuard)
  resetPassword(@Param('id') id: string, @Body() dto: ResetPasswordDto) {
    return this.adminUsersService.resetPassword(id, dto.password);
  }

  // ─── Matrículas manuales ──────────────────────────────────────────────────

  @Get('users/:id/enrollments')
  @UseGuards(SameAcademyUserGuard)
  getEnrollments(@Param('id') id: string) {
    return this.adminUsersService.getEnrollments(id);
  }

  @Post('users/:id/enrollments')
  @UseGuards(SameAcademyUserGuard)
  enroll(@Param('id') id: string, @Body() dto: EnrollUserDto) {
    return this.adminUsersService.enroll(id, dto.courseId);
  }

  @Delete('users/:id/enrollments/:courseId')
  @UseGuards(SameAcademyUserGuard)
  unenroll(@Param('id') id: string, @Param('courseId') courseId: string) {
    return this.adminUsersService.unenroll(id, courseId);
  }

  @Get('metrics')
  getMetrics(@CurrentAcademy() academyId: string | null) {
    return this.adminAnalyticsService.getMetrics(academyId);
  }

  @Get('analytics')
  getAnalytics(@CurrentAcademy() academyId: string | null, @Query() query: AnalyticsQueryDto) {
    return this.adminAnalyticsService.getAnalytics(query, academyId);
  }

  @Get('analytics/retention')
  getRetention(@CurrentAcademy() academyId: string | null) {
    return this.adminRetentionService.getRetention(academyId);
  }

  @Get('courses')
  listCourses(
    @Query('page') page = '1',
    @Query('limit') limit = '10',
    @Query('schoolYearId') schoolYearId?: string,
    @Query('search') search?: string,
  ) {
    return this.adminContentService.listCourses({
      page: parseInt(page, 10),
      limit: parseInt(limit, 10),
      schoolYearId,
      search,
    });
  }

  // Debe declararse ANTES que DELETE /admin/courses/:id para evitar conflictos de rutas
  @Get('courses/:courseId/detail')
  getCourseDetail(@Param('courseId') courseId: string) {
    return this.adminContentService.getCourseDetail(courseId);
  }

  @Post('courses/generate')
  generateCourse(@Request() req: { user: { id: string } }, @Body() dto: GenerateCourseDto) {
    return this.courseGeneratorService.generateAndCreate(req.user.id, dto.name, dto.schoolYearId);
  }

  @Post('courses/import')
  importCourse(@Body() dto: ImportCourseDto) {
    return this.adminContentService.importCourse(dto);
  }

  @Delete('courses/:id')
  deleteCourse(@Param('id') id: string) {
    return this.adminContentService.deleteCourse(id);
  }

  // ─── Módulos ──────────────────────────────────────────────────────────────

  // Debe declararse ANTES que POST /admin/courses/:courseId/modules para evitar conflictos
  @Post('courses/:courseId/modules/generate')
  generateModule(
    @Request() req: { user: { id: string } },
    @Param('courseId') courseId: string,
    @Body() dto: GenerateModuleDto,
  ) {
    return this.courseGeneratorService.generateAndCreateModule(req.user.id, courseId, dto.name);
  }

  @Post('courses/:courseId/modules')
  createModule(@Param('courseId') courseId: string, @Body() dto: CreateModuleDto) {
    return this.adminContentService.createModule(courseId, dto);
  }

  @Patch('modules/:moduleId')
  updateModule(@Param('moduleId') moduleId: string, @Body() dto: UpdateModuleDto) {
    return this.adminContentService.updateModule(moduleId, dto);
  }

  @Delete('modules/:moduleId')
  deleteModule(@Param('moduleId') moduleId: string) {
    return this.adminContentService.deleteModule(moduleId);
  }

  // ─── Lecciones ────────────────────────────────────────────────────────────

  // Debe declararse ANTES que POST /admin/modules/:moduleId/lessons
  @Post('modules/:moduleId/lessons/generate')
  generateLesson(
    @Request() req: { user: { id: string } },
    @Param('moduleId') moduleId: string,
    @Body() dto: GenerateLessonDto,
  ) {
    return this.courseGeneratorService.generateAndCreateLesson(req.user.id, moduleId, dto.topic);
  }

  @Post('modules/:moduleId/lessons')
  createLesson(@Param('moduleId') moduleId: string, @Body() dto: CreateLessonDto) {
    return this.adminContentService.createLesson(moduleId, dto);
  }

  @Patch('lessons/:lessonId')
  updateLesson(@Param('lessonId') lessonId: string, @Body() dto: UpdateLessonDto) {
    return this.adminContentService.updateLesson(lessonId, dto);
  }

  @Delete('lessons/:lessonId')
  deleteLesson(@Param('lessonId') lessonId: string) {
    return this.adminContentService.deleteLesson(lessonId);
  }

  @Get('lessons/:lessonId/youtube-candidates')
  getYoutubeCandidates(@Param('lessonId') lessonId: string, @Query('exclude') exclude?: string) {
    const excludeIds = exclude ? exclude.split(',').filter(Boolean) : [];
    return this.adminContentService.getYoutubeCandidates(lessonId, excludeIds);
  }

  // ─── Quiz ─────────────────────────────────────────────────────────────────

  @Post('lessons/:lessonId/quiz')
  initQuiz(@Param('lessonId') lessonId: string) {
    return this.adminContentService.initQuiz(lessonId);
  }

  // ─── Preguntas ────────────────────────────────────────────────────────────

  // Debe declararse ANTES que POST /admin/quizzes/:quizId/questions
  @Post('quizzes/:quizId/questions/generate')
  generateQuestion(
    @Request() req: { user: { id: string } },
    @Param('quizId') quizId: string,
    @Body() dto: GenerateQuestionDto,
  ) {
    return this.courseGeneratorService.generateAndCreateQuestion(req.user.id, quizId, dto.topic);
  }

  @Post('quizzes/:quizId/questions')
  createQuestion(@Param('quizId') quizId: string, @Body() dto: CreateQuestionDto) {
    return this.adminContentService.createQuestion(quizId, dto);
  }

  @Patch('questions/:questionId')
  updateQuestion(@Param('questionId') questionId: string, @Body() dto: UpdateQuestionDto) {
    return this.adminContentService.updateQuestion(questionId, dto);
  }

  @Delete('questions/:questionId')
  deleteQuestion(@Param('questionId') questionId: string) {
    return this.adminContentService.deleteQuestion(questionId);
  }

  // ─── Canjes ───────────────────────────────────────────────────────────────

  @Get('redemptions')
  listRedemptions(
    @CurrentAcademy() academyId: string | null,
    @Query('page') page = '1',
    @Query('limit') limit = '20',
  ) {
    return this.adminGamificationService.listRedemptions(academyId, {
      page: parseInt(page, 10),
      limit: parseInt(limit, 10),
    });
  }

  @Patch('redemptions/:id/deliver')
  markRedemptionDelivered(
    @Param('id') id: string,
    @CurrentAcademy() academyId: string | null,
  ) {
    return this.adminGamificationService.markRedemptionDelivered(id, academyId);
  }

  // ─── Retos ────────────────────────────────────────────────────────────────

  @Get('challenges')
  listChallenges(@Query('page') page = '1', @Query('limit') limit = '20') {
    return this.adminGamificationService.listChallenges({
      page: parseInt(page, 10),
      limit: parseInt(limit, 10),
    });
  }

  @Post('challenges')
  createChallenge(@Body() dto: CreateChallengeDto) {
    return this.adminGamificationService.createChallenge(dto);
  }

  @Patch('challenges/:challengeId')
  updateChallenge(@Param('challengeId') id: string, @Body() dto: UpdateChallengeDto) {
    return this.adminGamificationService.updateChallenge(id, dto);
  }

  @Delete('challenges/:challengeId')
  deleteChallenge(@Param('challengeId') id: string) {
    return this.adminGamificationService.deleteChallenge(id);
  }

  @Patch('challenges/:challengeId/toggle')
  toggleChallenge(@Param('challengeId') id: string) {
    return this.adminGamificationService.toggleChallenge(id);
  }

  // ─── Banco de preguntas de examen ──────────────────────────────────────────

  @Get('exam-questions')
  getExamQuestions(@Query('courseId') courseId?: string, @Query('moduleId') moduleId?: string) {
    return this.adminExamsService.getExamQuestions(courseId, moduleId);
  }

  // Debe declararse ANTES que POST /admin/exam-questions para evitar conflictos de ruta
  @Post('exam-questions/import')
  importExamQuestions(@Body() dto: ImportExamQuestionsDto) {
    return this.adminExamsService.importExamQuestions(dto);
  }

  @Post('exam-questions/generate')
  generateExamQuestions(
    @Request() req: { user: { id: string } },
    @Body() dto: GenerateExamQuestionsDto,
  ) {
    return this.courseGeneratorService.generateExamQuestions(req.user.id, dto.topic, dto.count ?? 3, {
      courseId: dto.courseId,
      moduleId: dto.moduleId,
    });
  }

  @Post('exam-questions')
  createExamQuestion(@Body() dto: CreateExamQuestionDto) {
    return this.adminExamsService.createExamQuestion(dto);
  }

  @Patch('exam-questions/:id')
  updateExamQuestion(@Param('id') id: string, @Body() dto: UpdateExamQuestionDto) {
    return this.adminExamsService.updateExamQuestion(id, dto);
  }

  @Delete('exam-questions/:id')
  deleteExamQuestion(@Param('id') id: string) {
    return this.adminExamsService.deleteExamQuestion(id);
  }

  @Get('exam-attempts')
  getExamAttempts(
    @CurrentAcademy() academyId: string | null,
    @Query('courseId') courseId?: string,
    @Query('moduleId') moduleId?: string,
    @Query('page') page = '1',
    @Query('limit') limit = '20',
  ) {
    return this.adminExamsService.getExamAttempts(courseId, moduleId, {
      page: parseInt(page, 10),
      limit: parseInt(limit, 10),
      academyId,
    });
  }

  // ─── Certificados ─────────────────────────────────────────────────────────

  @Get('certificates')
  getAllCertificates(
    @CurrentAcademy() academyId: string | null,
    @Query('page') page = '1',
    @Query('limit') limit = '10',
  ) {
    return this.certificatesService.getAllCertificates({
      academyId,
      page: parseInt(page, 10),
      limit: parseInt(limit, 10),
    });
  }

  @Post('certificates')
  @UseGuards(SameAcademyUserGuard)
  issueCertificate(@Body() dto: IssueCertificateDto) {
    return this.certificatesService.issueManual(dto);
  }
}
