package com.uniline.app.data.repository

import com.uniline.app.core.security.TokenManager
import com.uniline.app.data.local.AnnouncementEntity
import com.uniline.app.data.local.AssignmentEntity
import com.uniline.app.data.local.GradeEntity
import com.uniline.app.data.local.ScheduleEntity
import com.uniline.app.data.local.UniLineDao
import com.uniline.app.data.remote.AnnouncementDto
import com.uniline.app.data.remote.ApiClient
import com.uniline.app.data.remote.AssignmentDto
import com.uniline.app.data.remote.AttendanceSummaryDto
import com.uniline.app.data.remote.DashboardStatsDto
import com.uniline.app.data.remote.GradeCreateRequest
import com.uniline.app.data.remote.GradeDto
import com.uniline.app.data.remote.GradeUpdateRequest
import com.uniline.app.data.remote.GroupDto
import com.uniline.app.data.remote.GroupStudentDto
import com.uniline.app.data.remote.LoginRequest
import com.uniline.app.data.remote.NoteDto
import com.uniline.app.data.remote.NotificationsResponseDto
import com.uniline.app.data.remote.RefreshRequest
import com.uniline.app.data.remote.ScheduleItemDto
import com.uniline.app.data.remote.SubjectDto
import com.uniline.app.data.remote.UserMeDto

data class SyncResult<T>(
    val data: T,
    val fromCache: Boolean = false
)

class UniLineRepository(
    private val apiClient: ApiClient,
    private val dao: UniLineDao,
    val tokenManager: TokenManager
) {
    suspend fun login(identifier: String, password: String): Result<UserMeDto> {
        return try {
            val res = apiClient.api().login(LoginRequest(identifier, password, "UniLine Android"))
            if (res.isSuccessful && res.body() != null) {
                val body = res.body()!!
                tokenManager.saveTokens(body.accessToken, body.refreshToken)
                Result.success(body.user)
            } else {
                Result.failure(Exception("Ошибка входа (${res.code()})"))
            }
        } catch (e: Exception) {
            Result.failure(Exception("Нет связи с сервером: ${e.localizedMessage}"))
        }
    }

    suspend fun getMe(): Result<UserMeDto> {
        return try {
            val res = apiClient.api().getMe()
            if (res.isSuccessful && res.body() != null) {
                Result.success(res.body()!!)
            } else if (res.code() == 401 && !tokenManager.refreshToken.isNullOrBlank()) {
                val ref = apiClient.api().refresh(RefreshRequest(tokenManager.refreshToken!!))
                if (ref.isSuccessful && ref.body() != null) {
                    tokenManager.saveTokens(ref.body()!!.accessToken, ref.body()!!.refreshToken)
                    Result.success(ref.body()!!.user)
                } else {
                    tokenManager.clearSession()
                    Result.failure(Exception("Сессия истекла"))
                }
            } else {
                Result.failure(Exception("Ошибка профиля (${res.code()})"))
            }
        } catch (e: Exception) {
            Result.failure(e)
        }
    }

    suspend fun logout() {
        try {
            tokenManager.refreshToken?.let {
                apiClient.api().logout(RefreshRequest(it))
            }
        } catch (_: Exception) {
        } finally {
            tokenManager.clearSession()
        }
    }

    suspend fun getSchedule(search: String? = null): SyncResult<List<ScheduleItemDto>> {
        return try {
            val res = apiClient.api().getSchedule(search)
            if (res.isSuccessful && res.body() != null) {
                val list = res.body()!!
                if (search.isNullOrBlank()) {
                    dao.clearSchedule()
                    dao.insertSchedule(list.map {
                        ScheduleEntity(
                            it.id, it.subjectName, it.subjectCode, it.colorHex, it.groupName,
                            it.teacherName, it.building, it.roomNumber, it.dayOfWeek,
                            it.startTime, it.endTime, it.durationMinutes, it.lessonType,
                            it.description, it.status
                        )
                    })
                    tokenManager.lastSyncTime = System.currentTimeMillis()
                }
                SyncResult(list, fromCache = false)
            } else {
                loadCachedSchedule()
            }
        } catch (_: Exception) {
            loadCachedSchedule()
        }
    }

    private suspend fun loadCachedSchedule(): SyncResult<List<ScheduleItemDto>> {
        val cached = dao.getAllSchedule().map {
            ScheduleItemDto(
                it.id, it.subjectName, it.subjectCode, it.colorHex, it.groupName,
                it.teacherName, it.building, it.roomNumber, it.dayOfWeek,
                it.startTime, it.endTime, it.durationMinutes, it.lessonType,
                it.description, it.status
            )
        }
        return SyncResult(cached, fromCache = true)
    }

    suspend fun getGrades(): SyncResult<List<GradeDto>> {
        return try {
            val res = apiClient.api().getGrades()
            if (res.isSuccessful && res.body() != null) {
                val list = res.body()!!
                dao.clearGrades()
                dao.insertGrades(list.map {
                    GradeEntity(
                        it.id, it.studentName, it.subjectName, it.subjectColor,
                        it.score, it.maxScore, it.percentage, it.letterGrade,
                        it.comment, it.gradedAt
                    )
                })
                SyncResult(list, false)
            } else {
                loadCachedGrades()
            }
        } catch (_: Exception) {
            loadCachedGrades()
        }
    }

    private suspend fun loadCachedGrades(): SyncResult<List<GradeDto>> {
        val cached = dao.getAllGrades().map {
            GradeDto(
                id = it.id,
                studentId = "",
                studentName = it.studentName,
                subjectId = "",
                subjectName = it.subjectName,
                subjectColor = it.subjectColor,
                score = it.score,
                maxScore = it.maxScore,
                percentage = it.percentage,
                letterGrade = it.letterGrade,
                comment = it.comment,
                gradedAt = it.gradedAt
            )
        }
        return SyncResult(cached, true)
    }

    suspend fun getGroupGrades(groupId: String, subjectId: String? = null): List<GradeDto> =
        runCatching { apiClient.api().getGrades(groupId, subjectId).body() ?: emptyList() }.getOrDefault(emptyList())

    suspend fun getGroupStudents(groupId: String): List<GroupStudentDto> =
        runCatching { apiClient.api().getGroupStudents(groupId).body() ?: emptyList() }.getOrDefault(emptyList())

    suspend fun getSubjects(groupId: String? = null): List<SubjectDto> =
        runCatching { apiClient.api().getSubjects(groupId).body() ?: emptyList() }.getOrDefault(emptyList())

    suspend fun createGrade(
        studentId: String,
        subjectId: String,
        score: Double,
        comment: String?,
        dateIso: String
    ): Result<GradeDto> = try {
        val res = apiClient.api().createGrade(
            GradeCreateRequest(
                studentId = studentId,
                subjectId = subjectId,
                score = score,
                maxScore = 100.0,
                gradeType = "REGULAR",
                comment = comment?.takeIf { it.isNotBlank() },
                gradedAt = "${dateIso}T12:00:00Z"
            )
        )
        if (res.isSuccessful && res.body() != null) Result.success(res.body()!!)
        else Result.failure(Exception("Ошибка выставления оценки (${res.code()})"))
    } catch (e: Exception) {
        Result.failure(Exception("Нет связи с сервером"))
    }

    suspend fun updateGrade(gradeId: String, score: Double, comment: String?): Result<GradeDto> = try {
        val res = apiClient.api().updateGrade(gradeId, GradeUpdateRequest(score, comment?.takeIf { it.isNotBlank() }))
        if (res.isSuccessful && res.body() != null) Result.success(res.body()!!)
        else Result.failure(Exception("Ошибка обновления оценки (${res.code()})"))
    } catch (e: Exception) {
        Result.failure(Exception("Нет связи с сервером"))
    }

    suspend fun getAssignments(): SyncResult<List<AssignmentDto>> {
        return try {
            val res = apiClient.api().getAssignments()
            if (res.isSuccessful && res.body() != null) {
                val list = res.body()!!
                dao.clearAssignments()
                dao.insertAssignments(list.map {
                    AssignmentEntity(
                        it.id, it.subjectName, it.subjectColor, it.groupName,
                        it.title, it.description, it.dueAt, it.maxScore, it.status
                    )
                })
                SyncResult(list, false)
            } else {
                loadCachedAssignments()
            }
        } catch (_: Exception) {
            loadCachedAssignments()
        }
    }

    private suspend fun loadCachedAssignments(): SyncResult<List<AssignmentDto>> {
        val cached = dao.getAllAssignments().map {
            AssignmentDto(
                it.id, it.subjectName, it.subjectColor, it.groupName,
                it.title, it.description, it.dueAt, it.maxScore, it.status
            )
        }
        return SyncResult(cached, true)
    }

    suspend fun getAnnouncements(): SyncResult<List<AnnouncementDto>> {
        return try {
            val res = apiClient.api().getAnnouncements()
            if (res.isSuccessful && res.body() != null) {
                val list = res.body()!!
                dao.clearAnnouncements()
                dao.insertAnnouncements(list.map {
                    AnnouncementEntity(it.id, it.title, it.content, it.authorName, it.targetType, it.createdAt)
                })
                SyncResult(list, false)
            } else {
                SyncResult(
                    dao.getAllAnnouncements().map {
                        AnnouncementDto(it.id, it.title, it.content, it.authorName, it.targetType, it.createdAt)
                    },
                    true
                )
            }
        } catch (_: Exception) {
            SyncResult(
                dao.getAllAnnouncements().map {
                    AnnouncementDto(it.id, it.title, it.content, it.authorName, it.targetType, it.createdAt)
                },
                true
            )
        }
    }

    suspend fun getAttendanceSummary(): AttendanceSummaryDto? =
        runCatching { apiClient.api().getAttendanceSummary().body() }.getOrNull()

    suspend fun qrCheckIn(token: String): Result<String> = try {
        val res = apiClient.api().qrCheckIn(mapOf("qr_token" to token))
        if (res.isSuccessful) Result.success("Посещаемость успешно отмечена!")
        else Result.failure(Exception("Ошибка QR-отметки (${res.code()})"))
    } catch (e: Exception) {
        Result.failure(Exception("Необходим интернет для QR-отметки"))
    }

    suspend fun submitAssignment(id: String, answer: String): Result<String> = try {
        val res = apiClient.api().submitAssignment(id, mapOf("answer_text" to answer))
        if (res.isSuccessful) Result.success("Работа отправлена")
        else Result.failure(Exception("Ошибка отправки (${res.code()})"))
    } catch (e: Exception) {
        Result.failure(Exception("Нет связи с сервером"))
    }

    suspend fun getNotifications(): NotificationsResponseDto? =
        runCatching { apiClient.api().getNotifications().body() }.getOrNull()

    suspend fun markAllNotificationsRead() {
        runCatching { apiClient.api().markAllNotificationsRead() }
    }

    suspend fun getNotes(): List<NoteDto> =
        runCatching { apiClient.api().getNotes().body() ?: emptyList() }.getOrDefault(emptyList())

    suspend fun createNote(title: String, content: String): Boolean =
        runCatching { apiClient.api().createNote(mapOf("title" to title, "content" to content)).isSuccessful }.getOrDefault(false)

    suspend fun toggleNote(id: String, completed: Boolean): Boolean =
        runCatching { apiClient.api().updateNote(id, mapOf("is_completed" to completed)).isSuccessful }.getOrDefault(false)

    suspend fun deleteNote(id: String): Boolean =
        runCatching { apiClient.api().deleteNote(id).isSuccessful }.getOrDefault(false)

    suspend fun getGroups(): List<GroupDto> =
        runCatching { apiClient.api().getGroups().body() ?: emptyList() }.getOrDefault(emptyList())

    suspend fun getDashboardAnalytics(): DashboardStatsDto? =
        runCatching { apiClient.api().getDashboardAnalytics().body() }.getOrNull()
}
