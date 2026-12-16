package com.uniline.app.data.remote

import com.google.gson.annotations.SerializedName
import retrofit2.Response
import retrofit2.http.Body
import retrofit2.http.DELETE
import retrofit2.http.GET
import retrofit2.http.PATCH
import retrofit2.http.POST
import retrofit2.http.Path
import retrofit2.http.Query

data class LoginRequest(
    val identifier: String,
    val password: String,
    @SerializedName("device_name") val deviceName: String = "Android App"
)

data class RefreshRequest(
    @SerializedName("refresh_token") val refreshToken: String
)

data class ProfileDto(
    val id: String,
    @SerializedName("first_name") val firstName: String,
    @SerializedName("last_name") val lastName: String,
    @SerializedName("full_name") val fullName: String,
    val phone: String?,
    @SerializedName("preferred_language") val preferredLanguage: String
)

data class UserMeDto(
    val id: String,
    val username: String,
    val email: String,
    val role: String,
    @SerializedName("is_active") val isActive: Boolean,
    @SerializedName("is_super_admin") val isSuperAdmin: Boolean,
    val profile: ProfileDto?,
    @SerializedName("group_name") val groupName: String?,
    @SerializedName("faculty_name") val facultyName: String?,
    @SerializedName("specialty_name") val specialtyName: String?,
    @SerializedName("course_year") val courseYear: Int?,
    @SerializedName("department_name") val departmentName: String?
)

data class TokenResponseDto(
    @SerializedName("access_token") val accessToken: String,
    @SerializedName("refresh_token") val refreshToken: String,
    val user: UserMeDto
)

data class ScheduleItemDto(
    val id: String,
    @SerializedName("subject_name") val subjectName: String,
    @SerializedName("subject_code") val subjectCode: String,
    @SerializedName("color_hex") val colorHex: String,
    @SerializedName("group_name") val groupName: String,
    @SerializedName("teacher_name") val teacherName: String,
    val building: String,
    @SerializedName("room_number") val roomNumber: String,
    @SerializedName("day_of_week") val dayOfWeek: Int,
    @SerializedName("start_time") val startTime: String,
    @SerializedName("end_time") val endTime: String,
    @SerializedName("duration_minutes") val durationMinutes: Int,
    @SerializedName("lesson_type") val lessonType: String,
    val description: String?,
    val status: String
)

data class GradeDto(
    val id: String,
    @SerializedName("student_id") val studentId: String = "",
    @SerializedName("student_name") val studentName: String,
    @SerializedName("subject_id") val subjectId: String = "",
    @SerializedName("subject_name") val subjectName: String,
    @SerializedName("subject_color") val subjectColor: String,
    val score: Double,
    @SerializedName("max_score") val maxScore: Double,
    val percentage: Double,
    @SerializedName("letter_grade") val letterGrade: String,
    @SerializedName("grade_type") val gradeType: String = "REGULAR",
    val comment: String?,
    @SerializedName("graded_at") val gradedAt: String
)

data class GradeCreateRequest(
    @SerializedName("student_id") val studentId: String,
    @SerializedName("subject_id") val subjectId: String,
    val score: Double,
    @SerializedName("max_score") val maxScore: Double = 100.0,
    @SerializedName("grade_type") val gradeType: String = "REGULAR",
    val comment: String? = null,
    @SerializedName("graded_at") val gradedAt: String? = null
)

data class GradeUpdateRequest(
    val score: Double,
    val comment: String? = null
)

data class GroupStudentDto(
    val id: String,
    @SerializedName("auth_user_id") val authUserId: String = "",
    @SerializedName("student_card_number") val studentCardNumber: String,
    @SerializedName("full_name") val fullName: String,
    @SerializedName("course_year") val courseYear: Int,
    val status: String
)

data class SubjectDto(
    val id: String,
    val name: String,
    val code: String,
    @SerializedName("color_hex") val colorHex: String = "#3DDC97"
)

data class AttendanceSummaryDto(
    val total: Int,
    val present: Int,
    val absent: Int,
    val late: Int,
    val excused: Int,
    @SerializedName("attendance_rate") val attendanceRate: Double
)

data class AssignmentDto(
    val id: String,
    @SerializedName("subject_name") val subjectName: String,
    @SerializedName("subject_color") val subjectColor: String,
    @SerializedName("group_name") val groupName: String,
    val title: String,
    val description: String,
    @SerializedName("due_at") val dueAt: String,
    @SerializedName("max_score") val maxScore: Double,
    val status: String
)

data class NotificationItemDto(
    val id: String,
    val type: String,
    val title: String,
    val body: String,
    @SerializedName("is_read") val isRead: Boolean,
    @SerializedName("created_at") val createdAt: String
)

data class NotificationsResponseDto(
    @SerializedName("unread_count") val unreadCount: Int,
    val items: List<NotificationItemDto>
)

data class AnnouncementDto(
    val id: String,
    val title: String,
    val content: String,
    @SerializedName("author_name") val authorName: String,
    @SerializedName("target_type") val targetType: String,
    @SerializedName("created_at") val createdAt: String
)

data class NoteDto(
    val id: String,
    val title: String,
    val content: String,
    @SerializedName("is_completed") val isCompleted: Boolean
)

data class GroupDto(
    val id: String,
    val name: String,
    @SerializedName("specialty_name") val specialtyName: String,
    @SerializedName("course_year") val courseYear: Int,
    @SerializedName("students_count") val studentsCount: Int
)

data class DashboardStatsDto(
    @SerializedName("total_students") val totalStudents: Int,
    @SerializedName("total_teachers") val totalTeachers: Int,
    @SerializedName("total_groups") val totalGroups: Int,
    @SerializedName("total_classrooms") val totalClassrooms: Int,
    @SerializedName("lessons_today") val lessonsToday: Int,
    @SerializedName("cancelled_lessons") val cancelledLessons: Int,
    @SerializedName("average_attendance") val averageAttendance: Double,
    @SerializedName("average_performance") val averagePerformance: Double,
    @SerializedName("active_assignments") val activeAssignments: Int,
    @SerializedName("free_classrooms_now") val freeClassroomsNow: Int
)

interface UniLineApi {
    @POST("auth/login")
    suspend fun login(@Body body: LoginRequest): Response<TokenResponseDto>

    @POST("auth/refresh")
    suspend fun refresh(@Body body: RefreshRequest): Response<TokenResponseDto>

    @POST("auth/logout")
    suspend fun logout(@Body body: RefreshRequest): Response<Map<String, Any>>

    @GET("auth/me")
    suspend fun getMe(): Response<UserMeDto>

    @GET("schedule")
    suspend fun getSchedule(@Query("search") search: String? = null): Response<List<ScheduleItemDto>>

    @GET("grades")
    suspend fun getGrades(
        @Query("group_id") groupId: String? = null,
        @Query("subject_id") subjectId: String? = null
    ): Response<List<GradeDto>>

    @POST("grades")
    suspend fun createGrade(@Body body: GradeCreateRequest): Response<GradeDto>

    @PATCH("grades/{id}")
    suspend fun updateGrade(
        @Path("id") id: String,
        @Body body: GradeUpdateRequest
    ): Response<GradeDto>

    @GET("groups/{id}/students")
    suspend fun getGroupStudents(@Path("id") groupId: String): Response<List<GroupStudentDto>>

    @GET("subjects")
    suspend fun getSubjects(@Query("group_id") groupId: String? = null): Response<List<SubjectDto>>

    @GET("attendance/summary")
    suspend fun getAttendanceSummary(): Response<AttendanceSummaryDto>

    @POST("attendance/qr/check-in")
    suspend fun qrCheckIn(@Body body: Map<String, String>): Response<Map<String, Any>>

    @GET("assignments")
    suspend fun getAssignments(): Response<List<AssignmentDto>>

    @POST("assignments/{id}/submit")
    suspend fun submitAssignment(
        @Path("id") id: String,
        @Body body: Map<String, String>
    ): Response<Map<String, Any>>

    @GET("announcements")
    suspend fun getAnnouncements(): Response<List<AnnouncementDto>>

    @GET("notifications")
    suspend fun getNotifications(): Response<NotificationsResponseDto>

    @POST("notifications/read-all")
    suspend fun markAllNotificationsRead(): Response<Map<String, Any>>

    @GET("notes")
    suspend fun getNotes(): Response<List<NoteDto>>

    @POST("notes")
    suspend fun createNote(@Body body: Map<String, String>): Response<NoteDto>

    @PATCH("notes/{id}")
    suspend fun updateNote(
        @Path("id") id: String,
        @Body body: Map<String, Any>
    ): Response<NoteDto>

    @DELETE("notes/{id}")
    suspend fun deleteNote(@Path("id") id: String): Response<Map<String, Any>>

    @GET("groups")
    suspend fun getGroups(): Response<List<GroupDto>>

    @GET("analytics/dashboard")
    suspend fun getDashboardAnalytics(): Response<DashboardStatsDto>
}
