package com.uniline.app.features.main

import androidx.lifecycle.ViewModel
import androidx.lifecycle.ViewModelProvider
import androidx.lifecycle.viewModelScope
import com.uniline.app.data.remote.AnnouncementDto
import com.uniline.app.data.remote.AssignmentDto
import com.uniline.app.data.remote.AttendanceSummaryDto
import com.uniline.app.data.remote.DashboardStatsDto
import com.uniline.app.data.remote.GradeDto
import com.uniline.app.data.remote.GroupDto
import com.uniline.app.data.remote.GroupStudentDto
import com.uniline.app.data.remote.NoteDto
import com.uniline.app.data.remote.NotificationItemDto
import com.uniline.app.data.remote.ScheduleItemDto
import com.uniline.app.data.remote.SubjectDto
import com.uniline.app.data.remote.UserMeDto
import com.uniline.app.data.repository.UniLineRepository
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.flow.update
import kotlinx.coroutines.launch
import java.time.LocalDate

data class UniLineUiState(
    val isSplashLoading: Boolean = true,
    val isLoading: Boolean = false,
    val user: UserMeDto? = null,
    val isOffline: Boolean = false,
    val lastSyncMillis: Long = 0L,
    val serverUrl: String = "",
    val themeMode: String = "dark",
    val language: String = "ru",
    val errorMessage: String? = null,
    val toastMessage: String? = null,
    val schedule: List<ScheduleItemDto> = emptyList(),
    val grades: List<GradeDto> = emptyList(),
    val attendanceSummary: AttendanceSummaryDto? = null,
    val assignments: List<AssignmentDto> = emptyList(),
    val announcements: List<AnnouncementDto> = emptyList(),
    val notifications: List<NotificationItemDto> = emptyList(),
    val unreadNotifications: Int = 0,
    val notes: List<NoteDto> = emptyList(),
    val groups: List<GroupDto> = emptyList(),
    val dashboardStats: DashboardStatsDto? = null,
    // Teacher & Admin Gradebook state (Group Tabs × Students × Dates)
    val selectedGroupId: String? = null,
    val groupStudents: List<GroupStudentDto> = emptyList(),
    val groupSubjects: List<SubjectDto> = emptyList(),
    val selectedSubjectId: String? = null,
    val groupGrades: List<GradeDto> = emptyList(),
    val selectedGradeDate: String = LocalDate.now().toString(),
    val isJournalLoading: Boolean = false
)

class UniLineViewModel(private val repo: UniLineRepository) : ViewModel() {
    private val _uiState = MutableStateFlow(
        UniLineUiState(
            serverUrl = repo.tokenManager.serverUrl,
            themeMode = repo.tokenManager.themeMode,
            language = repo.tokenManager.language,
            lastSyncMillis = repo.tokenManager.lastSyncTime
        )
    )
    val uiState: StateFlow<UniLineUiState> = _uiState.asStateFlow()

    init {
        checkSession()
    }

    fun checkSession() {
        viewModelScope.launch {
            if (!repo.tokenManager.hasSession()) {
                _uiState.update { it.copy(isSplashLoading = false, user = null) }
                return@launch
            }
            val me = repo.getMe()
            if (me.isSuccess) {
                _uiState.update { it.copy(isSplashLoading = false, user = me.getOrNull(), isOffline = false) }
                refreshAll()
            } else {
                val cached = repo.getSchedule()
                if (cached.data.isNotEmpty()) {
                    _uiState.update {
                        it.copy(
                            isSplashLoading = false,
                            isOffline = true,
                            schedule = cached.data,
                            user = UserMeDto(
                                id = "offline",
                                username = "offline",
                                email = "",
                                role = "STUDENT",
                                isActive = true,
                                isSuperAdmin = false,
                                profile = null,
                                groupName = null,
                                facultyName = null,
                                specialtyName = null,
                                courseYear = null,
                                departmentName = null
                            )
                        )
                    }
                } else {
                    _uiState.update { it.copy(isSplashLoading = false, user = null) }
                }
            }
        }
    }

    fun updateServerUrl(url: String) {
        repo.tokenManager.serverUrl = url.trim()
        _uiState.update { it.copy(serverUrl = repo.tokenManager.serverUrl, toastMessage = "Адрес сервера сохранён") }
    }

    fun setThemeMode(mode: String) {
        repo.tokenManager.themeMode = mode
        _uiState.update { it.copy(themeMode = mode) }
    }

    fun setLanguage(langCode: String) {
        repo.tokenManager.language = langCode
        val msg = when (langCode) {
            "kk" -> "Тіл өзгертілді: Қазақша"
            "en" -> "Language changed: English"
            else -> "Язык изменён: Русский"
        }
        _uiState.update { it.copy(language = langCode, toastMessage = msg) }
    }

    fun clearToast() {
        _uiState.update { it.copy(toastMessage = null, errorMessage = null) }
    }

    fun login(identifier: String, password: String, serverUrl: String) {
        viewModelScope.launch {
            repo.tokenManager.serverUrl = serverUrl.trim()
            _uiState.update { it.copy(serverUrl = repo.tokenManager.serverUrl, isLoading = true, errorMessage = null) }
            val result = repo.login(identifier, password)
            if (result.isSuccess) {
                _uiState.update { it.copy(isLoading = false, user = result.getOrNull(), isOffline = false) }
                refreshAll()
            } else {
                _uiState.update { it.copy(isLoading = false, errorMessage = result.exceptionOrNull()?.message) }
            }
        }
    }

    fun logout() {
        viewModelScope.launch {
            repo.logout()
            _uiState.update {
                UniLineUiState(
                    isSplashLoading = false,
                    serverUrl = repo.tokenManager.serverUrl,
                    themeMode = repo.tokenManager.themeMode,
                    language = repo.tokenManager.language
                )
            }
        }
    }

    fun refreshAll() {
        viewModelScope.launch {
            _uiState.update { it.copy(isLoading = true) }
            val role = _uiState.value.user?.role ?: "STUDENT"
            val sch = repo.getSchedule()
            val gr = repo.getGrades()
            val asgn = repo.getAssignments()
            val ann = repo.getAnnouncements()
            val att = repo.getAttendanceSummary()
            val notifs = repo.getNotifications()
            val notes = if (role == "STUDENT") repo.getNotes() else emptyList()
            val groups = repo.getGroups()
            val stats = if (role != "STUDENT") repo.getDashboardAnalytics() else null

            _uiState.update {
                it.copy(
                    isLoading = false,
                    isOffline = sch.fromCache,
                    lastSyncMillis = repo.tokenManager.lastSyncTime,
                    schedule = sch.data,
                    grades = gr.data,
                    assignments = asgn.data,
                    announcements = ann.data,
                    attendanceSummary = att,
                    notifications = notifs?.items ?: emptyList(),
                    unreadNotifications = notifs?.unreadCount ?: 0,
                    notes = notes,
                    groups = groups,
                    dashboardStats = stats
                )
            }

            if (role != "STUDENT" && groups.isNotEmpty()) {
                val targetGroupId = _uiState.value.selectedGroupId?.takeIf { id -> groups.any { it.id == id } }
                    ?: groups.first().id
                selectJournalGroup(targetGroupId)
            }
        }
    }

    fun selectJournalGroup(groupId: String) {
        viewModelScope.launch {
            _uiState.update { it.copy(selectedGroupId = groupId, isJournalLoading = true) }
            val students = repo.getGroupStudents(groupId)
            val subjects = repo.getSubjects(groupId).ifEmpty { repo.getSubjects(null) }
            val subjectId = _uiState.value.selectedSubjectId?.takeIf { id -> subjects.any { it.id == id } }
                ?: subjects.firstOrNull()?.id
            val grades = repo.getGroupGrades(groupId, subjectId)
            _uiState.update {
                it.copy(
                    groupStudents = students,
                    groupSubjects = subjects,
                    selectedSubjectId = subjectId,
                    groupGrades = grades,
                    isJournalLoading = false
                )
            }
        }
    }

    fun selectJournalSubject(subjectId: String) {
        val groupId = _uiState.value.selectedGroupId ?: return
        viewModelScope.launch {
            _uiState.update { it.copy(selectedSubjectId = subjectId, isJournalLoading = true) }
            val grades = repo.getGroupGrades(groupId, subjectId)
            _uiState.update { it.copy(groupGrades = grades, isJournalLoading = false) }
        }
    }

    fun selectGradeDate(dateIso: String) {
        _uiState.update { it.copy(selectedGradeDate = dateIso) }
    }

    fun saveStudentGrade(
        studentId: String,
        existingGradeId: String?,
        score: Double,
        comment: String?,
        dateIso: String
    ) {
        val groupId = _uiState.value.selectedGroupId ?: return
        val subjectId = _uiState.value.selectedSubjectId ?: return
        viewModelScope.launch {
            val res = if (!existingGradeId.isNullOrBlank()) {
                repo.updateGrade(existingGradeId, score, comment)
            } else {
                repo.createGrade(studentId, subjectId, score, comment, dateIso)
            }
            if (res.isSuccess) {
                val refreshed = repo.getGroupGrades(groupId, subjectId)
                _uiState.update {
                    it.copy(
                        groupGrades = refreshed,
                        toastMessage = "Оценка ${score.toInt()} б. сохранена ($dateIso)"
                    )
                }
            } else {
                _uiState.update {
                    it.copy(toastMessage = res.exceptionOrNull()?.message ?: "Не удалось сохранить оценку")
                }
            }
        }
    }

    fun submitQrCheckIn(qrToken: String) {
        viewModelScope.launch {
            val res = repo.qrCheckIn(qrToken.trim())
            _uiState.update {
                it.copy(toastMessage = res.getOrNull() ?: res.exceptionOrNull()?.message)
            }
            if (res.isSuccess) refreshAll()
        }
    }

    fun submitAssignment(assignmentId: String, answer: String) {
        viewModelScope.launch {
            val res = repo.submitAssignment(assignmentId, answer)
            _uiState.update {
                it.copy(toastMessage = res.getOrNull() ?: res.exceptionOrNull()?.message)
            }
            if (res.isSuccess) refreshAll()
        }
    }

    fun addNote(title: String, content: String) {
        viewModelScope.launch {
            if (repo.createNote(title, content)) {
                val notes = repo.getNotes()
                _uiState.update { it.copy(notes = notes, toastMessage = "Заметка сохранена 🔒") }
            }
        }
    }

    fun toggleNote(id: String, completed: Boolean) {
        viewModelScope.launch {
            if (repo.toggleNote(id, completed)) {
                _uiState.update { it.copy(notes = repo.getNotes()) }
            }
        }
    }

    fun deleteNote(id: String) {
        viewModelScope.launch {
            if (repo.deleteNote(id)) {
                _uiState.update { it.copy(notes = repo.getNotes()) }
            }
        }
    }

    fun markAllNotificationsRead() {
        viewModelScope.launch {
            repo.markAllNotificationsRead()
            val notifs = repo.getNotifications()
            _uiState.update {
                it.copy(
                    notifications = notifs?.items ?: it.notifications,
                    unreadNotifications = 0
                )
            }
        }
    }

    class Factory(private val repo: UniLineRepository) : ViewModelProvider.Factory {
        @Suppress("UNCHECKED_CAST")
        override fun <T : ViewModel> create(modelClass: Class<T>): T = UniLineViewModel(repo) as T
    }
}
