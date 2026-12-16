package com.uniline.app.features.dashboard

import androidx.compose.animation.AnimatedVisibility
import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.Canvas
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.LazyRow
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.rounded.ArrowBack
import androidx.compose.material.icons.automirrored.rounded.Assignment
import androidx.compose.material.icons.automirrored.rounded.Logout
import androidx.compose.material.icons.automirrored.rounded.MenuBook
import androidx.compose.material.icons.rounded.Add
import androidx.compose.material.icons.rounded.CalendarMonth
import androidx.compose.material.icons.rounded.CalendarToday
import androidx.compose.material.icons.rounded.ChevronRight
import androidx.compose.material.icons.rounded.DarkMode
import androidx.compose.material.icons.rounded.Delete
import androidx.compose.material.icons.rounded.Dns
import androidx.compose.material.icons.rounded.Edit
import androidx.compose.material.icons.rounded.Grade
import androidx.compose.material.icons.rounded.Groups
import androidx.compose.material.icons.rounded.Language
import androidx.compose.material.icons.rounded.LightMode
import androidx.compose.material.icons.rounded.Notifications
import androidx.compose.material.icons.rounded.Palette
import androidx.compose.material.icons.rounded.QrCodeScanner
import androidx.compose.material.icons.rounded.Refresh
import androidx.compose.material.icons.rounded.School
import androidx.compose.material.icons.rounded.Sync
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.graphics.drawscope.Stroke
import androidx.compose.ui.graphics.vector.ImageVector
import com.uniline.app.ui.theme.UniLineLogoCanvas
import androidx.compose.ui.text.style.TextAlign
import com.uniline.app.data.remote.ScheduleItemDto
import com.uniline.app.features.schedule.MetroPassBottomSheet
import java.time.LocalTime
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.Card
import androidx.compose.material3.CardDefaults
import androidx.compose.material3.Checkbox
import androidx.compose.material3.CheckboxDefaults
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.ExperimentalMaterial3Api
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.ModalBottomSheet
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.Surface
import androidx.compose.material3.Switch
import androidx.compose.material3.SwitchDefaults
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.input.KeyboardType
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.uniline.app.R
import com.uniline.app.data.remote.GradeDto
import com.uniline.app.data.remote.GroupStudentDto
import com.uniline.app.features.main.UniLineUiState
import com.uniline.app.ui.components.AssignmentCard
import com.uniline.app.ui.components.EmptyState
import com.uniline.app.ui.components.GradeCard
import com.uniline.app.ui.components.GradesDonutChartCard
import com.uniline.app.ui.components.KpiMiniTile
import com.uniline.app.ui.components.LanguagePickerSheet
import com.uniline.app.ui.components.NotificationItem
import com.uniline.app.ui.components.PerformanceLineChartCard
import com.uniline.app.ui.components.SegmentedPillToggle
import com.uniline.app.ui.components.UserAvatar
import com.uniline.app.ui.theme.themeSafeAccent
import com.uniline.app.ui.theme.uniColors
import com.uniline.app.ui.theme.uniStrings
import java.text.SimpleDateFormat
import java.time.LocalDate
import java.time.format.DateTimeFormatter
import java.util.Date
import java.util.Locale

private data class QuickTile(
    val label: String,
    val icon: ImageVector,
    val accent: Color,
    val onClick: () -> Unit
)

private fun hhmmToMinutes(hhmm: String): Int {
    val parts = hhmm.split(":")
    if (parts.size < 2) return 0
    return (parts[0].toIntOrNull() ?: 0) * 60 + (parts[1].toIntOrNull() ?: 0)
}

@Composable
fun HomeDashboardScreen(
    state: UniLineUiState,
    onNavigateRoute: (String) -> Unit,
    onOpenNotifications: () -> Unit,
    onQrCheckIn: (String) -> Unit,
    onSaveLessonNote: (String, String) -> Unit,
    onRefresh: () -> Unit
) {
    val c = MaterialTheme.uniColors
    val s = MaterialTheme.uniStrings
    val user = state.user ?: return
    var qrInput by remember { mutableStateOf("") }
    var showQrBox by remember { mutableStateOf(false) }
    var selectedHomeTicket by remember { mutableStateOf<ScheduleItemDto?>(null) }

    val todayDow = LocalDate.now().dayOfWeek.value
    val nowMinutes = LocalTime.now().let { it.hour * 60 + it.minute }
    val todayLessons = remember(state.schedule, todayDow) {
        state.schedule.filter { it.dayOfWeek == todayDow }.sortedBy { hhmmToMinutes(it.startTime) }
    }
    // Always show lessons on Home (today's lessons on weekdays, or nearest upcoming day on weekends!)
    val (displayLessons, displayDayLabel, isActuallyToday) = remember(state.schedule, todayLessons, todayDow, s) {
        if (todayLessons.isNotEmpty()) {
            Triple(todayLessons, "", true)
        } else {
            val upcomingDay = state.schedule.map { it.dayOfWeek }.distinct().sorted()
                .firstOrNull { it > todayDow } ?: state.schedule.minOfOrNull { it.dayOfWeek }
            val dayNames = s.daysShort.toMap()
            if (upcomingDay != null) {
                Triple(
                    state.schedule.filter { it.dayOfWeek == upcomingDay }.sortedBy { hhmmToMinutes(it.startTime) },
                    dayNames[upcomingDay] ?: "",
                    false
                )
            } else {
                Triple(emptyList(), "", true)
            }
        }
    }
    val nextLesson = displayLessons.firstOrNull { !isActuallyToday || hhmmToMinutes(it.endTime) > nowMinutes }
        ?: displayLessons.firstOrNull()

    val roleLabel = when (user.role) {
        "TEACHER" -> s.roleTeacher
        "ADMIN" -> s.roleAdmin
        else -> s.roleStudent
    }

    LazyColumn(
        contentPadding = PaddingValues(16.dp),
        verticalArrangement = Arrangement.spacedBy(14.dp),
        modifier = Modifier
            .fillMaxSize()
            .background(c.bg)
    ) {
        // 1. Reference-style Header Row (Avatar + Name + Role Pill + Notifications Bell)
        item {
            Row(
                modifier = Modifier.fillMaxWidth(),
                verticalAlignment = Alignment.CenterVertically
            ) {
                UserAvatar(
                    name = user.profile?.fullName ?: user.username,
                    size = 52.dp,
                    modifier = Modifier.clickable { onNavigateRoute("profile") }
                )
                Spacer(Modifier.width(12.dp))
                Column(modifier = Modifier.weight(1f)) {
                    Text(
                        user.profile?.fullName ?: user.username,
                        fontSize = 17.sp,
                        fontWeight = FontWeight.ExtraBold,
                        color = c.text,
                        maxLines = 1,
                        overflow = TextOverflow.Ellipsis
                    )
                    Text(
                        when (user.role) {
                            "STUDENT" -> "${s.groupWord} ${user.groupName ?: "—"} · ${user.courseYear ?: "—"} ${s.courseShort}"
                            "TEACHER" -> user.departmentName ?: s.roleTeacher
                            else -> user.facultyName ?: s.roleAdmin
                        },
                        fontSize = 12.sp,
                        color = c.muted,
                        maxLines = 1,
                        overflow = TextOverflow.Ellipsis
                    )
                    Spacer(Modifier.height(4.dp))
                    Surface(
                        color = c.mint.copy(alpha = 0.16f),
                        shape = RoundedCornerShape(99.dp)
                    ) {
                        Text(
                            roleLabel,
                            fontSize = 10.sp,
                            fontWeight = FontWeight.ExtraBold,
                            color = c.mint,
                            modifier = Modifier.padding(horizontal = 9.dp, vertical = 2.dp)
                        )
                    }
                }
                Row(horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                    Box {
                        IconButton(
                            onClick = onOpenNotifications,
                            modifier = Modifier
                                .size(40.dp)
                                .clip(RoundedCornerShape(12.dp))
                                .background(c.card)
                                .border(1.dp, c.border, RoundedCornerShape(12.dp))
                        ) {
                            Icon(Icons.Rounded.Notifications, contentDescription = null, tint = c.text, modifier = Modifier.size(20.dp))
                        }
                        if (state.unreadNotifications > 0) {
                            Box(
                                modifier = Modifier
                                    .align(Alignment.TopEnd)
                                    .padding(6.dp)
                                    .size(9.dp)
                                    .clip(CircleShape)
                                    .background(c.coral)
                            )
                        }
                    }
                    IconButton(
                        onClick = onRefresh,
                        modifier = Modifier
                            .size(40.dp)
                            .clip(RoundedCornerShape(12.dp))
                            .background(c.card)
                            .border(1.dp, c.border, RoundedCornerShape(12.dp))
                    ) {
                        Icon(Icons.Rounded.Refresh, contentDescription = null, tint = c.mint, modifier = Modifier.size(20.dp))
                    }
                }
            }
        }

        // 2. Highlighted "Ближайшая пара" / Hero Banner (Theme-aware in Dark & Light!)
        item {
            Box(
                modifier = Modifier
                    .fillMaxWidth()
                    .clip(RoundedCornerShape(22.dp))
                    .background(Brush.linearGradient(listOf(c.heroStart, c.heroEnd)))
                    .border(1.dp, c.mint.copy(alpha = 0.32f), RoundedCornerShape(22.dp))
                    .clickable { onNavigateRoute("schedule") }
                    .padding(18.dp)
            ) {
                Column {
                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        horizontalArrangement = Arrangement.SpaceBetween,
                        verticalAlignment = Alignment.CenterVertically
                    ) {
                        Text(
                            when (user.role) {
                                "ADMIN" -> s.campusOnlineEyebrow
                                else -> s.nextLessonEyebrow
                            },
                            fontSize = 10.5.sp,
                            fontWeight = FontWeight.ExtraBold,
                            color = c.heroEyebrow,
                            letterSpacing = 1.sp
                        )
                        Surface(
                            color = c.mint,
                            shape = RoundedCornerShape(99.dp)
                        ) {
                            Text(
                                when (user.role) {
                                    "ADMIN" -> "LIVE"
                                    else -> nextLesson?.startTime ?: s.freeLabel
                                },
                                fontSize = 10.5.sp,
                                fontWeight = FontWeight.ExtraBold,
                                color = c.onAccent,
                                modifier = Modifier.padding(horizontal = 9.dp, vertical = 3.dp)
                            )
                        }
                    }
                    Spacer(Modifier.height(8.dp))
                    Text(
                        when (user.role) {
                            "ADMIN" -> s.campusNormalTitle
                            else -> nextLesson?.subjectName ?: s.noTrainsToday
                        },
                        fontSize = 19.sp,
                        fontWeight = FontWeight.ExtraBold,
                        color = c.heroText,
                        maxLines = 2,
                        overflow = TextOverflow.Ellipsis
                    )
                    Spacer(Modifier.height(4.dp))
                    Text(
                        when (user.role) {
                            "ADMIN" -> "${s.lessonsTodayKpi}: ${state.dashboardStats?.lessonsToday ?: 0} • ${s.freeRoomsPrefix} ${state.dashboardStats?.freeClassroomsNow ?: 0}"
                            "TEACHER" -> nextLesson?.let { "${it.startTime} – ${it.endTime} • ${it.groupName} • ${it.roomNumber} (${it.building})" }
                                ?: s.teacherFreeSub
                            else -> nextLesson?.let { "${it.startTime} – ${it.endTime} • ${it.roomNumber} (${it.building})" }
                                ?: s.freeDaySub
                        },
                        fontSize = 12.5.sp,
                        color = c.heroSub
                    )
                }
            }
        }

        // 3. Compact 3-in-a-row KPI Tiles (Matching reference! ZERO GPA for Teacher/Admin!)
        item {
            if (user.role == "STUDENT") {
                val avgPct = if (state.grades.isNotEmpty()) state.grades.map { it.percentage }.average() else 0.0
                val gpa5 = if (state.grades.isNotEmpty()) "%.1f".format((avgPct / 100.0) * 5.0) else "—"
                val attRate = state.attendanceSummary?.let { "${it.attendanceRate.toInt()}%" } ?: "—"
                Row(horizontalArrangement = Arrangement.spacedBy(10.dp), modifier = Modifier.fillMaxWidth()) {
                    KpiMiniTile(
                        value = "${todayLessons.size}",
                        label = s.lessonsTodayKpi,
                        accent = c.mint,
                        modifier = Modifier.weight(1f),
                        onClick = { onNavigateRoute("schedule") }
                    )
                    KpiMiniTile(
                        value = attRate,
                        label = s.attendanceKpi,
                        accent = c.blue,
                        modifier = Modifier.weight(1f),
                        onClick = { showQrBox = !showQrBox }
                    )
                    KpiMiniTile(
                        value = gpa5,
                        label = s.gpaKpi,
                        accent = c.purple,
                        modifier = Modifier.weight(1f),
                        onClick = { onNavigateRoute("grades") }
                    )
                }
            } else if (user.role == "TEACHER") {
                Row(horizontalArrangement = Arrangement.spacedBy(10.dp), modifier = Modifier.fillMaxWidth()) {
                    KpiMiniTile(
                        value = "${todayLessons.size}",
                        label = s.lessonsTodayKpi,
                        accent = c.mint,
                        modifier = Modifier.weight(1f),
                        onClick = { onNavigateRoute("schedule") }
                    )
                    KpiMiniTile(
                        value = "${state.groups.size}",
                        label = s.myGroupsKpi,
                        accent = c.blue,
                        modifier = Modifier.weight(1f),
                        onClick = { onNavigateRoute("grades") }
                    )
                    KpiMiniTile(
                        value = "${state.assignments.size}",
                        label = s.tasksKpi,
                        accent = c.coral,
                        modifier = Modifier.weight(1f),
                        onClick = { onNavigateRoute("tasks") }
                    )
                }
            } else {
                val st = state.dashboardStats
                Row(horizontalArrangement = Arrangement.spacedBy(10.dp), modifier = Modifier.fillMaxWidth()) {
                    KpiMiniTile(
                        value = "${st?.totalStudents ?: 0}",
                        label = s.studentsKpi,
                        accent = c.mint,
                        modifier = Modifier.weight(1f),
                        onClick = { onNavigateRoute("groups") }
                    )
                    KpiMiniTile(
                        value = "${st?.lessonsToday ?: 0}",
                        label = s.lessonsTodayKpi,
                        accent = c.blue,
                        modifier = Modifier.weight(1f),
                        onClick = { onNavigateRoute("schedule") }
                    )
                    KpiMiniTile(
                        value = "${st?.averageAttendance?.toInt() ?: 0}%",
                        label = s.campusAttKpi,
                        accent = c.purple,
                        modifier = Modifier.weight(1f),
                        onClick = { onNavigateRoute("grades") }
                    )
                }
            }
        }

        // Optional collapsible Student QR Check-in box
        if (user.role == "STUDENT") {
            item {
                AnimatedVisibility(visible = showQrBox) {
                    Card(
                        shape = RoundedCornerShape(18.dp),
                        colors = CardDefaults.cardColors(containerColor = c.card),
                        border = BorderStroke(1.dp, c.mint.copy(alpha = 0.4f))
                    ) {
                        Column(modifier = Modifier.padding(14.dp)) {
                            Row(verticalAlignment = Alignment.CenterVertically) {
                                Icon(Icons.Rounded.QrCodeScanner, null, tint = c.mint)
                                Spacer(Modifier.width(8.dp))
                                Text(s.qrCheckinTitle, fontWeight = FontWeight.Bold, fontSize = 14.sp, color = c.text)
                            }
                            Spacer(Modifier.height(10.dp))
                            Row(horizontalArrangement = Arrangement.spacedBy(8.dp), verticalAlignment = Alignment.CenterVertically) {
                                OutlinedTextField(
                                    value = qrInput,
                                    onValueChange = { qrInput = it },
                                    placeholder = { Text("UNILINE-QR-...", fontSize = 12.sp) },
                                    singleLine = true,
                                    shape = RoundedCornerShape(12.dp),
                                    modifier = Modifier.weight(1f)
                                )
                                Button(
                                    onClick = {
                                        if (qrInput.isNotBlank()) {
                                            onQrCheckIn(qrInput)
                                            qrInput = ""
                                            showQrBox = false
                                        }
                                    },
                                    colors = ButtonDefaults.buttonColors(containerColor = c.mint, contentColor = c.onAccent),
                                    shape = RoundedCornerShape(12.dp)
                                ) {
                                    Text("OK", fontWeight = FontWeight.ExtraBold)
                                }
                            }
                        }
                    }
                }
            }
        }

        // 4. "Сегодня на линии" — Exact Reference Layout: Left Time + Colored-Left-Edge Card + "СЕЙЧАС" Badge
        item {
            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.SpaceBetween,
                verticalAlignment = Alignment.CenterVertically
            ) {
                Text(
                    when {
                        !isActuallyToday && displayDayLabel.isNotBlank() -> "${s.upcomingLessons} ($displayDayLabel)"
                        user.role == "TEACHER" -> s.myLessonsToday
                        user.role == "ADMIN" -> s.campusLine
                        else -> s.todayOnLine
                    },
                    fontWeight = FontWeight.ExtraBold,
                    fontSize = 15.5.sp,
                    color = c.text
                )
                Text(
                    s.allLessonsArrow,
                    fontSize = 12.sp,
                    fontWeight = FontWeight.Bold,
                    color = c.mint,
                    modifier = Modifier.clickable { onNavigateRoute("schedule") }
                )
            }
        }
        if (displayLessons.isEmpty()) {
            item {
                Card(
                    shape = RoundedCornerShape(16.dp),
                    colors = CardDefaults.cardColors(containerColor = c.card),
                    border = BorderStroke(1.dp, c.border),
                    modifier = Modifier.fillMaxWidth()
                ) {
                    Text(
                        s.noTrainsToday,
                        fontSize = 13.sp,
                        color = c.muted,
                        modifier = Modifier.padding(16.dp)
                    )
                }
            }
        } else {
            items(displayLessons.take(4), key = { it.id }) { lesson ->
                val accent = themeSafeAccent(lesson.colorHex, c.isDark, c.mint)
                val isNow = isActuallyToday &&
                    nowMinutes >= hhmmToMinutes(lesson.startTime) &&
                    nowMinutes < hhmmToMinutes(lesson.endTime)

                Row(
                    modifier = Modifier
                        .fillMaxWidth()
                        .clickable { selectedHomeTicket = lesson },
                    verticalAlignment = Alignment.Top,
                    horizontalArrangement = Arrangement.spacedBy(10.dp)
                ) {
                    // Left Time Column outside card (like reference screenshot!)
                    Text(
                        lesson.startTime,
                        fontSize = 12.5.sp,
                        fontWeight = FontWeight.Bold,
                        color = if (isNow) c.mint else c.muted,
                        modifier = Modifier
                            .width(46.dp)
                            .padding(top = 13.dp)
                    )

                    // Rounded card with curved colored left border accent
                    Box(
                        modifier = Modifier
                            .weight(1f)
                            .clip(RoundedCornerShape(16.dp))
                            .background(accent)
                            .padding(start = 4.dp)
                    ) {
                        Column(
                            modifier = Modifier
                                .fillMaxWidth()
                                .clip(RoundedCornerShape(topStart = 12.dp, bottomStart = 12.dp, topEnd = 16.dp, bottomEnd = 16.dp))
                                .background(c.card)
                                .border(
                                    1.dp,
                                    if (isNow) c.mint.copy(alpha = 0.5f) else c.border,
                                    RoundedCornerShape(topStart = 12.dp, bottomStart = 12.dp, topEnd = 16.dp, bottomEnd = 16.dp)
                                )
                                .padding(horizontal = 14.dp, vertical = 12.dp)
                        ) {
                            Row(
                                modifier = Modifier.fillMaxWidth(),
                                horizontalArrangement = Arrangement.SpaceBetween,
                                verticalAlignment = Alignment.CenterVertically
                            ) {
                                Text(
                                    lesson.subjectName,
                                    fontWeight = FontWeight.ExtraBold,
                                    fontSize = 14.sp,
                                    color = c.text,
                                    maxLines = 1,
                                    overflow = TextOverflow.Ellipsis,
                                    modifier = Modifier.weight(1f)
                                )
                                if (isNow) {
                                    Spacer(Modifier.width(8.dp))
                                    Surface(
                                        color = c.mint.copy(alpha = 0.16f),
                                        shape = RoundedCornerShape(8.dp)
                                    ) {
                                        Text(
                                            s.nowBadge,
                                            fontSize = 9.5.sp,
                                            fontWeight = FontWeight.ExtraBold,
                                            color = c.mint,
                                            modifier = Modifier.padding(horizontal = 7.dp, vertical = 3.dp)
                                        )
                                    }
                                }
                            }
                            Spacer(Modifier.height(4.dp))
                            Text(
                                "${if (user.role == "TEACHER") lesson.groupName else lesson.teacherName} · ${s.roomPrefix} ${lesson.roomNumber}",
                                fontSize = 12.sp,
                                color = c.muted,
                                maxLines = 1,
                                overflow = TextOverflow.Ellipsis
                            )
                        }
                    }
                }
            }
        }

        // 5. Quick Access — 4 Square Icon Tiles in One Row
        item {
            val quickTiles = when (user.role) {
                "TEACHER" -> listOf(
                    QuickTile(s.quickJournal, Icons.AutoMirrored.Rounded.MenuBook, c.mint) { onNavigateRoute("grades") },
                    QuickTile(s.quickClasses, Icons.Rounded.CalendarMonth, c.blue) { onNavigateRoute("schedule") },
                    QuickTile(s.quickTasks, Icons.AutoMirrored.Rounded.Assignment, c.purple) { onNavigateRoute("tasks") },
                    QuickTile(s.quickAlerts, Icons.Rounded.Notifications, c.yellow) { onOpenNotifications() }
                )
                "ADMIN" -> listOf(
                    QuickTile(s.quickGroups, Icons.Rounded.Groups, c.mint) { onNavigateRoute("groups") },
                    QuickTile(s.quickJournal, Icons.AutoMirrored.Rounded.MenuBook, c.blue) { onNavigateRoute("grades") },
                    QuickTile(s.quickClasses, Icons.Rounded.CalendarMonth, c.purple) { onNavigateRoute("schedule") },
                    QuickTile(s.quickAlerts, Icons.Rounded.Notifications, c.yellow) { onOpenNotifications() }
                )
                else -> listOf(
                    QuickTile(s.quickSchedule, Icons.Rounded.CalendarMonth, c.mint) { onNavigateRoute("schedule") },
                    QuickTile(s.quickGrades, Icons.Rounded.Grade, c.blue) { onNavigateRoute("grades") },
                    QuickTile(s.quickQr, Icons.Rounded.QrCodeScanner, c.purple) { showQrBox = !showQrBox },
                    QuickTile(s.quickTasks, Icons.AutoMirrored.Rounded.Assignment, c.yellow) { onNavigateRoute("tasks") }
                )
            }
            Column(verticalArrangement = Arrangement.spacedBy(10.dp)) {
                Text(s.quickAccess, fontWeight = FontWeight.ExtraBold, fontSize = 15.5.sp, color = c.text)
                Row(
                    horizontalArrangement = Arrangement.spacedBy(8.dp),
                    modifier = Modifier.fillMaxWidth()
                ) {
                    quickTiles.forEach { tile ->
                        Card(
                            modifier = Modifier
                                .weight(1f)
                                .clickable { tile.onClick() },
                            shape = RoundedCornerShape(16.dp),
                            colors = CardDefaults.cardColors(containerColor = c.card),
                            border = BorderStroke(1.dp, c.border)
                        ) {
                            Column(
                                modifier = Modifier
                                    .fillMaxWidth()
                                    .padding(vertical = 13.dp, horizontal = 4.dp),
                                horizontalAlignment = Alignment.CenterHorizontally,
                                verticalArrangement = Arrangement.spacedBy(6.dp)
                            ) {
                                Box(
                                    modifier = Modifier
                                        .size(34.dp)
                                        .clip(RoundedCornerShape(10.dp))
                                        .background(tile.accent.copy(alpha = 0.14f)),
                                    contentAlignment = Alignment.Center
                                ) {
                                    Icon(tile.icon, contentDescription = null, tint = tile.accent, modifier = Modifier.size(19.dp))
                                }
                                Text(
                                    tile.label,
                                    fontSize = 10.5.sp,
                                    fontWeight = FontWeight.Bold,
                                    color = c.text,
                                    maxLines = 1,
                                    overflow = TextOverflow.Ellipsis,
                                    textAlign = TextAlign.Center
                                )
                            }
                        }
                    }
                }
            }
        }

        // 5. Role-specific sections below
        if (user.role == "STUDENT") {
            if (state.assignments.isNotEmpty()) {
                item {
                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        horizontalArrangement = Arrangement.SpaceBetween,
                        verticalAlignment = Alignment.CenterVertically
                    ) {
                        Text(s.upcomingTasks, fontWeight = FontWeight.ExtraBold, fontSize = 15.sp, color = c.text)
                        Text(
                            s.allArrow,
                            fontSize = 12.sp,
                            fontWeight = FontWeight.Bold,
                            color = c.mint,
                            modifier = Modifier.clickable { onNavigateRoute("tasks") }
                        )
                    }
                }
                items(state.assignments.take(2)) { a -> AssignmentCard(a) }
            }

            if (state.grades.isNotEmpty()) {
                item {
                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        horizontalArrangement = Arrangement.SpaceBetween,
                        verticalAlignment = Alignment.CenterVertically
                    ) {
                        Text(s.recentGrades, fontWeight = FontWeight.ExtraBold, fontSize = 15.sp, color = c.text)
                        Text(
                            s.performanceArrow,
                            fontSize = 12.sp,
                            fontWeight = FontWeight.Bold,
                            color = c.mint,
                            modifier = Modifier.clickable { onNavigateRoute("grades") }
                        )
                    }
                }
                items(state.grades.take(3)) { g -> GradeCard(g) }
            }
        } else {
            // Teacher / Admin quick action card straight to Electronic Gradebook
            item {
                Card(
                    modifier = Modifier
                        .fillMaxWidth()
                        .clickable { onNavigateRoute("grades") },
                    shape = RoundedCornerShape(18.dp),
                    colors = CardDefaults.cardColors(containerColor = c.card),
                    border = BorderStroke(1.dp, c.mint.copy(alpha = 0.45f))
                ) {
                    Row(
                        modifier = Modifier.fillMaxWidth().padding(16.dp),
                        verticalAlignment = Alignment.CenterVertically
                    ) {
                        Box(
                            modifier = Modifier
                                .size(44.dp)
                                .clip(RoundedCornerShape(13.dp))
                                .background(c.mint.copy(alpha = 0.16f)),
                            contentAlignment = Alignment.Center
                        ) {
                            Icon(Icons.Rounded.Edit, null, tint = c.mint, modifier = Modifier.size(22.dp))
                        }
                        Spacer(Modifier.width(12.dp))
                        Column(modifier = Modifier.weight(1f)) {
                            Text(s.groupJournalCardTitle, fontWeight = FontWeight.ExtraBold, fontSize = 14.5.sp, color = c.text)
                            Text(s.groupJournalCardSub, fontSize = 11.5.sp, color = c.muted)
                        }
                        Icon(Icons.Rounded.ChevronRight, null, tint = c.mint)
                    }
                }
            }
        }

        // Announcements
        if (state.announcements.isNotEmpty()) {
            item { Text(s.announcements, fontWeight = FontWeight.ExtraBold, fontSize = 15.sp, color = c.text) }
            items(state.announcements.take(2)) { ann ->
                Card(
                    shape = RoundedCornerShape(16.dp),
                    colors = CardDefaults.cardColors(containerColor = c.card),
                    border = BorderStroke(1.dp, c.border)
                ) {
                    Column(modifier = Modifier.padding(14.dp)) {
                        Text(ann.title, fontWeight = FontWeight.Bold, fontSize = 14.sp, color = c.text)
                        Spacer(Modifier.height(4.dp))
                        Text(ann.content, fontSize = 12.sp, color = c.muted, maxLines = 3, overflow = TextOverflow.Ellipsis)
                        Spacer(Modifier.height(6.dp))
                        Text(ann.authorName, fontSize = 11.sp, fontWeight = FontWeight.Bold, color = c.blue)
                    }
                }
            }
        }
    }

    // Clicking any lesson card on Home opens its white "Проездной" ticket right away!
    selectedHomeTicket?.let { ticket ->
        val stationNum = (displayLessons.indexOfFirst { it.id == ticket.id } + 1).coerceAtLeast(1)
        MetroPassBottomSheet(
            ticket = ticket,
            stationNum = stationNum,
            totalStations = displayLessons.size.coerceAtLeast(1),
            userRole = user.role,
            onDismiss = { selectedHomeTicket = null },
            onSaveLessonNote = onSaveLessonNote
        )
    }
}

/**
 * Dual-purpose Grades Screen:
 * - STUDENT: Reference-matched "Успеваемость" (Donut Chart + Line Chart + Subject list)
 * - TEACHER / ADMIN: "Журнал оценок" with GROUP TABS × SUBJECTS × DATES + clickable students!
 */
@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun GradesOrJournalScreen(
    state: UniLineUiState,
    onSelectGroup: (String) -> Unit,
    onSelectSubject: (String) -> Unit,
    onSelectDate: (String) -> Unit,
    onSaveGrade: (studentId: String, existingGradeId: String?, score: Double, comment: String?, dateIso: String) -> Unit
) {
    val c = MaterialTheme.uniColors
    val s = MaterialTheme.uniStrings
    val role = state.user?.role ?: "STUDENT"

    if (role == "STUDENT") {
        var periodIdx by remember { mutableIntStateOf(0) }
        val grades = state.grades
        val avgPct = if (grades.isNotEmpty()) grades.map { it.percentage }.average() else 0.0
        val gpa5 = if (grades.isNotEmpty()) "%.1f".format((avgPct / 100.0) * 5.0) else "—"
        val totalG = grades.size.coerceAtLeast(1)
        val excPct = if (grades.isEmpty()) 62 else (grades.count { it.percentage >= 90 } * 100 / totalG)
        val goodPct = if (grades.isEmpty()) 28 else (grades.count { it.percentage in 75.0..89.99 } * 100 / totalG)
        val satPct = if (grades.isEmpty()) 10 else (100 - excPct - goodPct).coerceAtLeast(0)

        val trendPoints = remember(grades) {
            if (grades.size >= 2) {
                grades.sortedBy { it.gradedAt }.takeLast(6).map { g ->
                    g.gradedAt.take(10).takeLast(5) to g.percentage.toFloat()
                }
            } else {
                listOf("09" to 80f, "10" to 85f, "11" to 83f, "12" to 90f, "01" to 94f)
            }
        }

        LazyColumn(
            contentPadding = PaddingValues(16.dp),
            verticalArrangement = Arrangement.spacedBy(14.dp),
            modifier = Modifier
                .fillMaxSize()
                .background(c.bg)
        ) {
            item {
                Text(s.performanceTitle, fontSize = 22.sp, fontWeight = FontWeight.ExtraBold, color = c.text)
            }
            item {
                SegmentedPillToggle(
                    options = listOf(s.periodSemester, s.periodYear, s.periodAll),
                    selectedIndex = periodIdx,
                    onSelect = { periodIdx = it }
                )
            }
            item {
                GradesDonutChartCard(
                    gpa5 = gpa5,
                    excellentPct = excPct,
                    goodPct = goodPct,
                    satisfactoryPct = satPct,
                    subtitle = s.gpaKpi
                )
            }
            item {
                PerformanceLineChartCard(points = trendPoints)
            }
            item {
                Text("${s.subjectsLabel} (${grades.size})", fontWeight = FontWeight.ExtraBold, fontSize = 15.sp, color = c.text)
            }
            if (grades.isEmpty()) {
                item { EmptyState(s.noGradesYet, s.noGradesSub) }
            } else {
                items(grades, key = { it.id }) { g -> GradeCard(g) }
            }
        }
        return
    }

    // ---------- TEACHER & ADMIN: GROUP-TABS × STUDENTS × DATES GRADEBOOK ----------
    val today = remember { LocalDate.now() }
    val baseDates = remember(state.groupGrades, state.selectedGradeDate) {
        val fromGrades = state.groupGrades.map { it.gradedAt.take(10) }
        val recent = (0L..5L).map { today.minusDays(it * 2).toString() }
        (fromGrades + recent + state.selectedGradeDate).distinct().sortedDescending()
    }
    val dateLocale = remember(s.code) {
        when (s.code) {
            "kk" -> Locale("kk")
            "en" -> Locale.ENGLISH
            else -> Locale("ru")
        }
    }
    val shortDateFmt = remember(dateLocale) { DateTimeFormatter.ofPattern("d MMM", dateLocale) }
    fun prettyDate(iso: String): String = runCatching {
        LocalDate.parse(iso).format(shortDateFmt)
    }.getOrDefault(iso)

    var editingStudent by remember { mutableStateOf<GroupStudentDto?>(null) }
    var editingExisting by remember { mutableStateOf<GradeDto?>(null) }

    LazyColumn(
        contentPadding = PaddingValues(16.dp),
        verticalArrangement = Arrangement.spacedBy(12.dp),
        modifier = Modifier
            .fillMaxSize()
            .background(c.bg)
    ) {
        item {
            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.SpaceBetween,
                verticalAlignment = Alignment.CenterVertically
            ) {
                Column {
                    Text(s.journalTitle, fontSize = 22.sp, fontWeight = FontWeight.ExtraBold, color = c.text)
                    Text(s.journalSubtitle, fontSize = 12.sp, color = c.muted)
                }
                Surface(color = c.mint.copy(alpha = 0.16f), shape = RoundedCornerShape(10.dp)) {
                    Text(
                        prettyDate(state.selectedGradeDate),
                        fontSize = 11.5.sp,
                        fontWeight = FontWeight.ExtraBold,
                        color = c.mint,
                        modifier = Modifier.padding(horizontal = 10.dp, vertical = 5.dp)
                    )
                }
            }
        }

        // GROUP TABS (each group has its own students!)
        item {
            LazyRow(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                items(state.groups, key = { it.id }) { g ->
                    val active = g.id == state.selectedGroupId
                    Surface(
                        shape = RoundedCornerShape(14.dp),
                        color = if (active) c.mint else c.card,
                        border = BorderStroke(1.dp, if (active) c.mint else c.border),
                        modifier = Modifier.clickable { onSelectGroup(g.id) }
                    ) {
                        Row(
                            modifier = Modifier.padding(horizontal = 14.dp, vertical = 10.dp),
                            verticalAlignment = Alignment.CenterVertically,
                            horizontalArrangement = Arrangement.spacedBy(6.dp)
                        ) {
                            Text(
                                g.name,
                                fontWeight = FontWeight.ExtraBold,
                                fontSize = 13.sp,
                                color = if (active) c.onAccent else c.text
                            )
                            Surface(
                                shape = RoundedCornerShape(99.dp),
                                color = if (active) c.onAccent.copy(alpha = 0.16f) else c.cardElevated
                            ) {
                                Text(
                                    "${g.studentsCount}",
                                    fontSize = 10.sp,
                                    fontWeight = FontWeight.ExtraBold,
                                    color = if (active) c.onAccent else c.muted,
                                    modifier = Modifier.padding(horizontal = 6.dp, vertical = 1.dp)
                                )
                            }
                        }
                    }
                }
            }
        }

        // SUBJECT SELECTOR CHIPS
        if (state.groupSubjects.isNotEmpty()) {
            item {
                LazyRow(horizontalArrangement = Arrangement.spacedBy(7.dp)) {
                    items(state.groupSubjects, key = { it.id }) { subj ->
                        val active = subj.id == state.selectedSubjectId
                        Surface(
                            shape = RoundedCornerShape(12.dp),
                            color = if (active) c.blue.copy(alpha = 0.16f) else c.card,
                            border = BorderStroke(1.dp, if (active) c.blue else c.border),
                            modifier = Modifier.clickable { onSelectSubject(subj.id) }
                        ) {
                            Text(
                                subj.name,
                                fontSize = 12.sp,
                                fontWeight = FontWeight.Bold,
                                color = if (active) c.blue else c.muted,
                                modifier = Modifier.padding(horizontal = 12.dp, vertical = 7.dp)
                            )
                        }
                    }
                }
            }
        }

        // DATE PILLS ROW (grade by date!)
        item {
            Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                Icon(Icons.Rounded.CalendarToday, null, tint = c.muted, modifier = Modifier.size(15.dp))
                Text(s.gradeDateLabel, fontSize = 12.sp, fontWeight = FontWeight.Bold, color = c.muted)
            }
            Spacer(Modifier.height(6.dp))
            LazyRow(horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                items(baseDates) { dateIso ->
                    val active = dateIso == state.selectedGradeDate
                    Surface(
                        shape = RoundedCornerShape(11.dp),
                        color = if (active) c.purple else c.card,
                        border = BorderStroke(1.dp, if (active) c.purple else c.border),
                        modifier = Modifier.clickable { onSelectDate(dateIso) }
                    ) {
                        Text(
                            if (dateIso == today.toString()) "${s.todayLabel} · ${prettyDate(dateIso)}" else prettyDate(dateIso),
                            fontSize = 11.5.sp,
                            fontWeight = FontWeight.Bold,
                            color = if (active) Color.White else c.text,
                            modifier = Modifier.padding(horizontal = 11.dp, vertical = 7.dp)
                        )
                    }
                }
            }
        }

        // STUDENTS OF THE SELECTED GROUP
        if (state.isJournalLoading) {
            item {
                Box(modifier = Modifier.fillMaxWidth().padding(32.dp), contentAlignment = Alignment.Center) {
                    CircularProgressIndicator(color = c.mint)
                }
            }
        } else if (state.groupStudents.isEmpty()) {
            item { EmptyState(s.noStudentsInGroup, s.pickOtherGroup) }
        } else {
            items(state.groupStudents, key = { it.id }) { st ->
                val studentAllGrades = state.groupGrades.filter { it.studentId == st.id }
                val dateGrade = studentAllGrades.firstOrNull { it.gradedAt.startsWith(state.selectedGradeDate) }
                val avgScore = if (studentAllGrades.isNotEmpty()) {
                    "%.0f%%".format(studentAllGrades.map { it.percentage }.average())
                } else "—"
                val badgeColor = when {
                    dateGrade == null -> c.muted
                    dateGrade.percentage >= 90 -> c.mint
                    dateGrade.percentage >= 75 -> c.blue
                    dateGrade.percentage >= 60 -> c.yellow
                    else -> c.coral
                }

                Card(
                    modifier = Modifier
                        .fillMaxWidth()
                        .clickable {
                            editingStudent = st
                            editingExisting = dateGrade
                        },
                    shape = RoundedCornerShape(16.dp),
                    colors = CardDefaults.cardColors(containerColor = c.card),
                    border = BorderStroke(1.dp, if (dateGrade != null) badgeColor.copy(alpha = 0.45f) else c.border)
                ) {
                    Row(
                        modifier = Modifier
                            .fillMaxWidth()
                            .padding(14.dp),
                        verticalAlignment = Alignment.CenterVertically
                    ) {
                        UserAvatar(st.fullName, size = 40.dp)
                        Spacer(Modifier.width(12.dp))
                        Column(modifier = Modifier.weight(1f)) {
                            Text(st.fullName, fontWeight = FontWeight.Bold, fontSize = 14.sp, color = c.text, maxLines = 1, overflow = TextOverflow.Ellipsis)
                            Text(
                                "${st.studentCardNumber} · ${s.avgShort} $avgScore",
                                fontSize = 11.5.sp,
                                color = c.muted
                            )
                        }
                        Surface(
                            shape = RoundedCornerShape(12.dp),
                            color = if (dateGrade != null) badgeColor.copy(alpha = 0.16f) else c.cardElevated,
                            border = BorderStroke(1.dp, if (dateGrade != null) badgeColor.copy(alpha = 0.5f) else c.border)
                        ) {
                            Text(
                                if (dateGrade != null) "${dateGrade.score.toInt()} (${dateGrade.letterGrade})" else s.addGradeBtn,
                                fontSize = 12.sp,
                                fontWeight = FontWeight.ExtraBold,
                                color = if (dateGrade != null) badgeColor else c.mint,
                                modifier = Modifier.padding(horizontal = 10.dp, vertical = 6.dp)
                            )
                        }
                    }
                }
            }
        }
    }

    // Grade Entry BottomSheet when clicking any student!
    editingStudent?.let { st ->
        val existing = editingExisting
        var scoreInput by remember(st.id, state.selectedGradeDate) {
            mutableStateOf(existing?.score?.toInt()?.toString() ?: "90")
        }
        var commentInput by remember(st.id, state.selectedGradeDate) {
            mutableStateOf(existing?.comment ?: "")
        }

        ModalBottomSheet(
            onDismissRequest = { editingStudent = null },
            containerColor = c.surface
        ) {
            Column(
                modifier = Modifier
                    .fillMaxWidth()
                    .padding(horizontal = 20.dp)
                    .padding(bottom = 28.dp),
                verticalArrangement = Arrangement.spacedBy(12.dp)
            ) {
                Surface(color = c.mint.copy(alpha = 0.16f), shape = RoundedCornerShape(8.dp)) {
                    Text(
                        "${state.groups.firstOrNull { it.id == state.selectedGroupId }?.name ?: ""} · ${prettyDate(state.selectedGradeDate)}",
                        fontSize = 11.sp,
                        fontWeight = FontWeight.ExtraBold,
                        color = c.mint,
                        modifier = Modifier.padding(horizontal = 9.dp, vertical = 4.dp)
                    )
                }
                Text(st.fullName, fontSize = 20.sp, fontWeight = FontWeight.ExtraBold, color = c.text)
                Text(
                    state.groupSubjects.firstOrNull { it.id == state.selectedSubjectId }?.name ?: "",
                    fontSize = 12.5.sp,
                    color = c.muted
                )

                Text(s.quickScorePick, fontSize = 11.5.sp, fontWeight = FontWeight.Bold, color = c.muted)
                Row(horizontalArrangement = Arrangement.spacedBy(6.dp), modifier = Modifier.fillMaxWidth()) {
                    listOf(100, 95, 90, 85).forEach { v ->
                        val sel = scoreInput == v.toString()
                        Surface(
                            shape = RoundedCornerShape(10.dp),
                            color = if (sel) c.mint else c.cardElevated,
                            border = BorderStroke(1.dp, if (sel) c.mint else c.border),
                            modifier = Modifier.weight(1f).clickable { scoreInput = v.toString() }
                        ) {
                            Box(contentAlignment = Alignment.Center, modifier = Modifier.padding(vertical = 9.dp)) {
                                Text("$v", fontWeight = FontWeight.ExtraBold, fontSize = 13.sp, color = if (sel) c.onAccent else c.text)
                            }
                        }
                    }
                }
                Row(horizontalArrangement = Arrangement.spacedBy(6.dp), modifier = Modifier.fillMaxWidth()) {
                    listOf(80, 75, 70, 60).forEach { v ->
                        val sel = scoreInput == v.toString()
                        Surface(
                            shape = RoundedCornerShape(10.dp),
                            color = if (sel) c.blue else c.cardElevated,
                            border = BorderStroke(1.dp, if (sel) c.blue else c.border),
                            modifier = Modifier.weight(1f).clickable { scoreInput = v.toString() }
                        ) {
                            Box(contentAlignment = Alignment.Center, modifier = Modifier.padding(vertical = 9.dp)) {
                                Text("$v", fontWeight = FontWeight.ExtraBold, fontSize = 13.sp, color = if (sel) Color.White else c.text)
                            }
                        }
                    }
                }

                OutlinedTextField(
                    value = scoreInput,
                    onValueChange = { scoreInput = it.filter { ch -> ch.isDigit() } },
                    label = { Text(s.exactScoreLabel) },
                    keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Number),
                    singleLine = true,
                    shape = RoundedCornerShape(14.dp),
                    modifier = Modifier.fillMaxWidth()
                )
                OutlinedTextField(
                    value = commentInput,
                    onValueChange = { commentInput = it },
                    label = { Text(s.commentLabel) },
                    singleLine = true,
                    shape = RoundedCornerShape(14.dp),
                    modifier = Modifier.fillMaxWidth()
                )

                Button(
                    onClick = {
                        val parsed = (scoreInput.toDoubleOrNull() ?: 0.0).coerceIn(0.0, 100.0)
                        onSaveGrade(st.id, existing?.id, parsed, commentInput.trim(), state.selectedGradeDate)
                        editingStudent = null
                    },
                    colors = ButtonDefaults.buttonColors(containerColor = c.mint, contentColor = c.onAccent),
                    shape = RoundedCornerShape(14.dp),
                    modifier = Modifier.fillMaxWidth().height(50.dp)
                ) {
                    Text(
                        if (existing != null) s.updateGradeBtn else s.assignGradeBtn,
                        fontWeight = FontWeight.ExtraBold,
                        fontSize = 15.sp
                    )
                }
            }
        }
    }
}

@Composable
fun TasksAndNotesScreen(
    state: UniLineUiState,
    onSubmitAssignment: (String, String) -> Unit,
    onAddNote: (String, String) -> Unit,
    onToggleNote: (String, Boolean) -> Unit,
    onDeleteNote: (String) -> Unit
) {
    val c = MaterialTheme.uniColors
    val s = MaterialTheme.uniStrings
    val isStudent = state.user?.role == "STUDENT"
    var tabIdx by remember { mutableIntStateOf(0) }
    var noteTitle by remember { mutableStateOf("") }

    val activeList = remember(state.assignments) { state.assignments.filter { it.status != "CHECKED" } }
    val doneList = remember(state.assignments) { state.assignments.filter { it.status == "CHECKED" } }
    val shown = if (tabIdx == 0) activeList else doneList

    LazyColumn(
        contentPadding = PaddingValues(16.dp),
        verticalArrangement = Arrangement.spacedBy(12.dp),
        modifier = Modifier
            .fillMaxSize()
            .background(c.bg)
    ) {
        item {
            Text(
                if (isStudent) s.tasksTitle else s.reviewWorksTitle,
                fontWeight = FontWeight.ExtraBold,
                fontSize = 22.sp,
                color = c.text
            )
        }
        item {
            SegmentedPillToggle(
                options = listOf("${s.activeTab} (${activeList.size})", "${s.completedTab} (${doneList.size})"),
                selectedIndex = tabIdx,
                onSelect = { tabIdx = it }
            )
        }

        if (shown.isEmpty()) {
            item { EmptyState(s.noTasksInTab) }
        } else {
            items(shown, key = { it.id }) { a ->
                AssignmentCard(
                    assignment = a,
                    onSubmitClick = if (isStudent) {
                        { onSubmitAssignment(a.id, "UniLine Android") }
                    } else null
                )
            }
        }

        // Student-only Private Notes
        if (isStudent) {
            item {
                Spacer(Modifier.height(8.dp))
                Text(s.notesTitle, fontWeight = FontWeight.ExtraBold, fontSize = 16.sp, color = c.text)
                Spacer(Modifier.height(8.dp))
                Row(horizontalArrangement = Arrangement.spacedBy(8.dp), verticalAlignment = Alignment.CenterVertically) {
                    OutlinedTextField(
                        value = noteTitle,
                        onValueChange = { noteTitle = it },
                        placeholder = { Text(s.noteInputPlaceholder, fontSize = 13.sp, maxLines = 1, overflow = TextOverflow.Ellipsis) },
                        singleLine = true,
                        shape = RoundedCornerShape(14.dp),
                        modifier = Modifier.weight(1f)
                    )
                    Button(
                        onClick = {
                            if (noteTitle.isNotBlank()) {
                                onAddNote(noteTitle.trim(), "")
                                noteTitle = ""
                            }
                        },
                        colors = ButtonDefaults.buttonColors(containerColor = c.mint, contentColor = c.onAccent),
                        shape = RoundedCornerShape(14.dp)
                    ) {
                        Icon(Icons.Rounded.Add, null)
                    }
                }
            }

            items(state.notes, key = { it.id }) { n ->
                Card(
                    shape = RoundedCornerShape(14.dp),
                    colors = CardDefaults.cardColors(containerColor = c.card),
                    border = BorderStroke(1.dp, c.border)
                ) {
                    Row(
                        modifier = Modifier
                            .fillMaxWidth()
                            .padding(horizontal = 10.dp, vertical = 6.dp),
                        verticalAlignment = Alignment.CenterVertically
                    ) {
                        Checkbox(
                            checked = n.isCompleted,
                            onCheckedChange = { onToggleNote(n.id, it) },
                            colors = CheckboxDefaults.colors(checkedColor = c.mint, checkmarkColor = c.onAccent)
                        )
                        Text(n.title, modifier = Modifier.weight(1f), fontSize = 14.sp, color = c.text)
                        IconButton(onClick = { onDeleteNote(n.id) }) {
                            Icon(Icons.Rounded.Delete, null, tint = c.coral)
                        }
                    }
                }
            }
        }
    }
}

@Composable
fun NotificationsScreen(
    state: UniLineUiState,
    onMarkAllRead: () -> Unit,
    onBack: (() -> Unit)? = null
) {
    val c = MaterialTheme.uniColors
    val s = MaterialTheme.uniStrings
    LazyColumn(
        contentPadding = PaddingValues(16.dp),
        verticalArrangement = Arrangement.spacedBy(10.dp),
        modifier = Modifier
            .fillMaxSize()
            .background(c.bg)
    ) {
        item {
            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.SpaceBetween,
                verticalAlignment = Alignment.CenterVertically
            ) {
                Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                    if (onBack != null) {
                        IconButton(onClick = onBack) {
                            Icon(Icons.AutoMirrored.Rounded.ArrowBack, null, tint = c.text)
                        }
                    }
                    Column {
                        Text(s.notificationsTitle, fontWeight = FontWeight.ExtraBold, fontSize = 20.sp, color = c.text)
                        Text("${s.unreadLabel} ${state.unreadNotifications}", fontSize = 12.sp, color = c.muted)
                    }
                }
                OutlinedButton(
                    onClick = onMarkAllRead,
                    shape = RoundedCornerShape(12.dp),
                    border = BorderStroke(1.dp, c.border)
                ) {
                    Text(s.readAllBtn, fontSize = 12.sp, color = c.mint, fontWeight = FontWeight.Bold)
                }
            }
        }
        if (state.notifications.isEmpty()) {
            item { EmptyState(s.noNotifications) }
        } else {
            items(state.notifications, key = { it.id }) { n -> NotificationItem(n) }
        }
    }
}

@Composable
fun GroupsListScreen(
    state: UniLineUiState,
    onOpenGroupJournal: (String) -> Unit
) {
    val c = MaterialTheme.uniColors
    val s = MaterialTheme.uniStrings
    LazyColumn(
        contentPadding = PaddingValues(16.dp),
        verticalArrangement = Arrangement.spacedBy(10.dp),
        modifier = Modifier
            .fillMaxSize()
            .background(c.bg)
    ) {
        item {
            Text(s.groupsTitle, fontWeight = FontWeight.ExtraBold, fontSize = 22.sp, color = c.text)
            Text(s.groupsSubtitle, fontSize = 12.sp, color = c.muted)
        }
        if (state.groups.isEmpty()) {
            item { EmptyState(s.noGroups) }
        } else {
            items(state.groups, key = { it.id }) { g ->
                Card(
                    modifier = Modifier
                        .fillMaxWidth()
                        .clickable { onOpenGroupJournal(g.id) },
                    shape = RoundedCornerShape(18.dp),
                    colors = CardDefaults.cardColors(containerColor = c.card),
                    border = BorderStroke(1.dp, c.border)
                ) {
                    Row(
                        modifier = Modifier
                            .fillMaxWidth()
                            .padding(16.dp),
                        horizontalArrangement = Arrangement.SpaceBetween,
                        verticalAlignment = Alignment.CenterVertically
                    ) {
                        Column(modifier = Modifier.weight(1f)) {
                            Text(g.name, fontWeight = FontWeight.ExtraBold, fontSize = 16.sp, color = c.mint)
                            Text("${g.specialtyName} · ${g.courseYear} ${s.courseShort}", fontSize = 12.sp, color = c.muted)
                        }
                        Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                            Surface(color = c.cardElevated, shape = RoundedCornerShape(10.dp)) {
                                Text(
                                    "${g.studentsCount} ${s.studentsShort}",
                                    fontWeight = FontWeight.Bold,
                                    fontSize = 12.sp,
                                    color = c.text,
                                    modifier = Modifier.padding(horizontal = 10.dp, vertical = 5.dp)
                                )
                            }
                            Icon(Icons.Rounded.ChevronRight, null, tint = c.muted)
                        }
                    }
                }
            }
        }
    }
}

/**
 * Flagship Profile Screen: Digital UniLine Campus ID Pass Card + Academic Info + Refined Settings Menu + Language Picker Sheet.
 */
@Composable
fun ProfileScreen(
    state: UniLineUiState,
    onThemeChange: (String) -> Unit,
    onLanguageChange: (String) -> Unit,
    onServerUrlChange: (String) -> Unit,
    onRefresh: () -> Unit,
    onLogout: () -> Unit
) {
    val c = MaterialTheme.uniColors
    val s = MaterialTheme.uniStrings
    val user = state.user ?: return
    var serverInput by remember(state.serverUrl) { mutableStateOf(state.serverUrl) }
    var notifEnabled by remember { mutableStateOf(true) }
    var showServerEditor by remember { mutableStateOf(false) }
    var showLanguagePicker by remember { mutableStateOf(false) }

    val syncLabel = if (state.lastSyncMillis > 0L) {
        SimpleDateFormat("HH:mm · dd.MM", Locale.getDefault()).format(Date(state.lastSyncMillis))
    } else "—"

    val roleLabel = when (user.role) {
        "STUDENT" -> "${s.roleStudent} · ${user.groupName ?: "—"}"
        "TEACHER" -> s.roleTeacher
        else -> s.roleAdmin
    }

    val cardMetrics: List<Pair<String, String>> = when (user.role) {
        "STUDENT" -> {
            val avgPct = if (state.grades.isNotEmpty()) state.grades.map { it.percentage }.average() else 0.0
            val gpa5 = if (state.grades.isNotEmpty()) "%.1f".format((avgPct / 100.0) * 5.0) else "—"
            val att = state.attendanceSummary?.let { "${it.attendanceRate.toInt()}%" } ?: "—"
            listOf(
                s.courseLabel to "${user.courseYear ?: "—"}",
                s.attShortLabel to att,
                s.avgLabel to gpa5
            )
        }
        "TEACHER" -> listOf(
            s.groupsLabel to "${state.groups.size}",
            s.classesLabel to "${state.schedule.size}",
            s.tasksKpi to "${state.assignments.size}"
        )
        else -> listOf(
            s.studentsKpi to "${state.dashboardStats?.totalStudents ?: 0}",
            s.groupsLabel to "${state.groups.size}",
            s.attShortLabel to "${state.dashboardStats?.averageAttendance?.toInt() ?: 0}%"
        )
    }

    LazyColumn(
        contentPadding = PaddingValues(16.dp),
        verticalArrangement = Arrangement.spacedBy(14.dp),
        modifier = Modifier
            .fillMaxSize()
            .background(c.bg)
    ) {
        // 1. Clean Top Header Bar
        item {
            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.SpaceBetween,
                verticalAlignment = Alignment.CenterVertically
            ) {
                Text(s.profileTitle, fontSize = 23.sp, fontWeight = FontWeight.ExtraBold, color = c.text)
                Row(horizontalArrangement = Arrangement.spacedBy(8.dp), verticalAlignment = Alignment.CenterVertically) {
                    Surface(
                        color = c.card,
                        shape = RoundedCornerShape(10.dp),
                        border = BorderStroke(1.dp, c.border)
                    ) {
                        Text(
                            "@${user.username}",
                            fontSize = 11.5.sp,
                            fontWeight = FontWeight.Bold,
                            color = c.muted,
                            modifier = Modifier.padding(horizontal = 10.dp, vertical = 6.dp)
                        )
                    }
                    IconButton(
                        onClick = { onThemeChange(if (c.isDark) "light" else "dark") },
                        modifier = Modifier
                            .size(36.dp)
                            .clip(RoundedCornerShape(10.dp))
                            .background(c.card)
                            .border(1.dp, c.border, RoundedCornerShape(10.dp))
                    ) {
                        Icon(
                            if (c.isDark) Icons.Rounded.LightMode else Icons.Rounded.DarkMode,
                            contentDescription = null,
                            tint = if (c.isDark) c.yellow else c.blue,
                            modifier = Modifier.size(18.dp)
                        )
                    }
                }
            }
        }

        // 2. Digital Campus ID Pass Card (Apple Wallet / Revolut Metal style!)
        item {
            val idGrad = if (c.isDark) {
                Brush.linearGradient(listOf(Color(0xFF103B43), Color(0xFF162544), Color(0xFF1E1C3D)))
            } else {
                Brush.linearGradient(listOf(Color(0xFFD5F5EA), Color(0xFFDCE8FF), Color(0xFFE9E2FF)))
            }
            val idText = if (c.isDark) Color(0xFFF3F6FF) else Color(0xFF0E1D31)
            val idSub = if (c.isDark) Color(0xFFBBD2E4) else Color(0xFF3E5570)
            val idGlass = if (c.isDark) Color.White.copy(alpha = 0.07f) else Color.White.copy(alpha = 0.72f)
            val idGlassBorder = if (c.isDark) Color.White.copy(alpha = 0.12f) else Color.White.copy(alpha = 0.9f)

            Box(
                modifier = Modifier
                    .fillMaxWidth()
                    .clip(RoundedCornerShape(24.dp))
                    .background(idGrad)
                    .border(1.dp, c.mint.copy(alpha = if (c.isDark) 0.32f else 0.4f), RoundedCornerShape(24.dp))
            ) {
                // Decorative geometric metro rings in background
                Canvas(modifier = Modifier.matchParentSize()) {
                    drawCircle(
                        color = c.mint.copy(alpha = if (c.isDark) 0.10f else 0.14f),
                        radius = size.width * 0.42f,
                        center = Offset(size.width * 0.92f, size.height * 0.12f)
                    )
                    drawCircle(
                        color = c.blue.copy(alpha = if (c.isDark) 0.10f else 0.12f),
                        radius = size.width * 0.34f,
                        center = Offset(size.width * 0.10f, size.height * 0.96f),
                        style = Stroke(width = 2.dp.toPx())
                    )
                }

                Column(
                    modifier = Modifier
                        .fillMaxWidth()
                        .padding(18.dp),
                    verticalArrangement = Arrangement.spacedBy(16.dp)
                ) {
                    // Card Brand Header
                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        horizontalArrangement = Arrangement.SpaceBetween,
                        verticalAlignment = Alignment.CenterVertically
                    ) {
                        Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                            UniLineLogoCanvas(size = 20.dp)
                            Text(
                                "UNILINE CAMPUS ID",
                                fontSize = 10.5.sp,
                                fontWeight = FontWeight.ExtraBold,
                                letterSpacing = 1.4.sp,
                                color = idSub
                            )
                        }
                        Surface(
                            color = c.mint.copy(alpha = if (c.isDark) 0.2f else 0.18f),
                            shape = RoundedCornerShape(99.dp)
                        ) {
                            Text(
                                s.activeBadge,
                                fontSize = 9.5.sp,
                                fontWeight = FontWeight.ExtraBold,
                                color = c.mint,
                                modifier = Modifier.padding(horizontal = 9.dp, vertical = 3.dp)
                            )
                        }
                    }

                    // User Identity Row
                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        verticalAlignment = Alignment.CenterVertically
                    ) {
                        UserAvatar(
                            name = user.profile?.fullName ?: user.username,
                            size = 64.dp,
                            showVerifiedBadge = true
                        )
                        Spacer(Modifier.width(14.dp))
                        Column(modifier = Modifier.weight(1f)) {
                            Text(
                                user.profile?.fullName ?: user.username,
                                fontSize = 19.sp,
                                fontWeight = FontWeight.ExtraBold,
                                color = idText,
                                maxLines = 1,
                                overflow = TextOverflow.Ellipsis
                            )
                            Spacer(Modifier.height(2.dp))
                            Text(roleLabel, fontSize = 13.sp, fontWeight = FontWeight.Bold, color = c.mint)
                            Text(
                                user.email,
                                fontSize = 11.5.sp,
                                color = idSub,
                                maxLines = 1,
                                overflow = TextOverflow.Ellipsis
                            )
                        }
                    }

                    // Bottom Frosted 3-Column Metrics Strip inside ID Card
                    Row(
                        modifier = Modifier
                            .fillMaxWidth()
                            .clip(RoundedCornerShape(16.dp))
                            .background(idGlass)
                            .border(1.dp, idGlassBorder, RoundedCornerShape(16.dp))
                            .padding(vertical = 11.dp, horizontal = 8.dp),
                        horizontalArrangement = Arrangement.SpaceEvenly
                    ) {
                        cardMetrics.forEach { (lbl, valStr) ->
                            Column(
                                horizontalAlignment = Alignment.CenterHorizontally,
                                modifier = Modifier.weight(1f)
                            ) {
                                Text(valStr, fontSize = 17.sp, fontWeight = FontWeight.ExtraBold, color = idText)
                                Text(lbl, fontSize = 10.5.sp, color = idSub, fontWeight = FontWeight.Medium)
                            }
                        }
                    }
                }
            }
        }

        // 3. University Affiliation Info Card
        if (!user.facultyName.isNullOrBlank() || !user.specialtyName.isNullOrBlank() || !user.departmentName.isNullOrBlank()) {
            item {
                Card(
                    shape = RoundedCornerShape(18.dp),
                    colors = CardDefaults.cardColors(containerColor = c.card),
                    border = BorderStroke(1.dp, c.border),
                    modifier = Modifier.fillMaxWidth()
                ) {
                    Row(
                        modifier = Modifier.fillMaxWidth().padding(14.dp),
                        verticalAlignment = Alignment.CenterVertically
                    ) {
                        Box(
                            modifier = Modifier
                                .size(38.dp)
                                .clip(RoundedCornerShape(11.dp))
                                .background(c.blue.copy(alpha = 0.14f)),
                            contentAlignment = Alignment.Center
                        ) {
                            Icon(Icons.Rounded.School, null, tint = c.blue, modifier = Modifier.size(20.dp))
                        }
                        Spacer(Modifier.width(12.dp))
                        Column(modifier = Modifier.weight(1f)) {
                            Text(
                                user.facultyName ?: user.departmentName ?: "Университет UniLine",
                                fontSize = 13.5.sp,
                                fontWeight = FontWeight.Bold,
                                color = c.text,
                                maxLines = 1,
                                overflow = TextOverflow.Ellipsis
                            )
                            Text(
                                user.specialtyName ?: user.departmentName ?: "Учебный профиль",
                                fontSize = 11.5.sp,
                                color = c.muted,
                                maxLines = 1,
                                overflow = TextOverflow.Ellipsis
                            )
                        }
                    }
                }
            }
        }

        // 4. Refined Settings Menu Card (Squircle Icon Badges + Inline Compact Controls)
        item {
            Text(s.settingsHeader, fontSize = 13.sp, fontWeight = FontWeight.ExtraBold, color = c.muted, modifier = Modifier.padding(start = 4.dp))
        }
        item {
            Card(
                modifier = Modifier.fillMaxWidth(),
                shape = RoundedCornerShape(20.dp),
                colors = CardDefaults.cardColors(containerColor = c.card),
                border = BorderStroke(1.dp, c.border)
            ) {
                Column(modifier = Modifier.padding(horizontal = 14.dp, vertical = 6.dp)) {
                    // Row 1: Compact Inline Theme Picker
                    Row(
                        modifier = Modifier
                            .fillMaxWidth()
                            .padding(vertical = 10.dp),
                        horizontalArrangement = Arrangement.SpaceBetween,
                        verticalAlignment = Alignment.CenterVertically
                    ) {
                        Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(12.dp)) {
                            Box(
                                modifier = Modifier
                                    .size(36.dp)
                                    .clip(RoundedCornerShape(11.dp))
                                    .background(c.mint.copy(alpha = 0.14f)),
                                contentAlignment = Alignment.Center
                            ) {
                                Icon(Icons.Rounded.Palette, null, tint = c.mint, modifier = Modifier.size(19.dp))
                            }
                            Text(s.themeLabel, fontWeight = FontWeight.Bold, fontSize = 14.sp, color = c.text)
                        }
                        Row(
                            modifier = Modifier
                                .clip(RoundedCornerShape(11.dp))
                                .background(c.cardElevated)
                                .border(1.dp, c.border, RoundedCornerShape(11.dp))
                                .padding(3.dp),
                            horizontalArrangement = Arrangement.spacedBy(3.dp)
                        ) {
                            listOf("dark" to s.themeDark, "light" to s.themeLight, "system" to s.themeAuto).forEach { (key, label) ->
                                val active = state.themeMode == key
                                Box(
                                    modifier = Modifier
                                        .clip(RoundedCornerShape(8.dp))
                                        .background(if (active) c.mint else Color.Transparent)
                                        .clickable { onThemeChange(key) }
                                        .padding(horizontal = 9.dp, vertical = 5.dp)
                                ) {
                                    Text(
                                        label,
                                        fontSize = 11.sp,
                                        fontWeight = FontWeight.ExtraBold,
                                        color = if (active) c.onAccent else c.muted
                                    )
                                }
                            }
                        }
                    }

                    HorizontalDivider(color = c.border.copy(alpha = 0.7f))

                    // Row 2: Notifications
                    Row(
                        modifier = Modifier
                            .fillMaxWidth()
                            .padding(vertical = 8.dp),
                        horizontalArrangement = Arrangement.SpaceBetween,
                        verticalAlignment = Alignment.CenterVertically
                    ) {
                        Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(12.dp)) {
                            Box(
                                modifier = Modifier
                                    .size(36.dp)
                                    .clip(RoundedCornerShape(11.dp))
                                    .background(c.blue.copy(alpha = 0.14f)),
                                contentAlignment = Alignment.Center
                            ) {
                                Icon(Icons.Rounded.Notifications, null, tint = c.blue, modifier = Modifier.size(19.dp))
                            }
                            Column {
                                Text(s.notificationsTitle, fontWeight = FontWeight.Bold, fontSize = 14.sp, color = c.text)
                                Text(s.notifSettingSub, fontSize = 11.sp, color = c.muted)
                            }
                        }
                        Switch(
                            checked = notifEnabled,
                            onCheckedChange = { notifEnabled = it },
                            colors = SwitchDefaults.colors(
                                checkedThumbColor = c.onAccent,
                                checkedTrackColor = c.mint
                            )
                        )
                    }

                    HorizontalDivider(color = c.border.copy(alpha = 0.7f))

                    // Row 3: Language Picker Modal Trigger
                    Row(
                        modifier = Modifier
                            .fillMaxWidth()
                            .clickable { showLanguagePicker = true }
                            .padding(vertical = 10.dp),
                        horizontalArrangement = Arrangement.SpaceBetween,
                        verticalAlignment = Alignment.CenterVertically
                    ) {
                        Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(12.dp)) {
                            Box(
                                modifier = Modifier
                                    .size(36.dp)
                                    .clip(RoundedCornerShape(11.dp))
                                    .background(c.purple.copy(alpha = 0.14f)),
                                contentAlignment = Alignment.Center
                            ) {
                                Icon(Icons.Rounded.Language, null, tint = c.purple, modifier = Modifier.size(19.dp))
                            }
                            Text(s.languageLabel, fontWeight = FontWeight.Bold, fontSize = 14.sp, color = c.text)
                        }
                        Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(4.dp)) {
                            Surface(color = c.purple.copy(alpha = 0.14f), shape = RoundedCornerShape(9.dp)) {
                                Text(
                                    s.nativeName,
                                    fontSize = 11.5.sp,
                                    fontWeight = FontWeight.ExtraBold,
                                    color = c.purple,
                                    modifier = Modifier.padding(horizontal = 9.dp, vertical = 4.dp)
                                )
                            }
                            Icon(Icons.Rounded.ChevronRight, null, tint = c.muted, modifier = Modifier.size(18.dp))
                        }
                    }

                    HorizontalDivider(color = c.border.copy(alpha = 0.7f))

                    // Row 4: Sync
                    Row(
                        modifier = Modifier
                            .fillMaxWidth()
                            .clickable { onRefresh() }
                            .padding(vertical = 10.dp),
                        horizontalArrangement = Arrangement.SpaceBetween,
                        verticalAlignment = Alignment.CenterVertically
                    ) {
                        Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(12.dp)) {
                            Box(
                                modifier = Modifier
                                    .size(36.dp)
                                    .clip(RoundedCornerShape(11.dp))
                                    .background(c.mint.copy(alpha = 0.14f)),
                                contentAlignment = Alignment.Center
                            ) {
                                Icon(Icons.Rounded.Sync, null, tint = c.mint, modifier = Modifier.size(19.dp))
                            }
                            Column {
                                Text(s.syncLabel, fontWeight = FontWeight.Bold, fontSize = 14.sp, color = c.text)
                                Text("${s.updatedPrefix} $syncLabel", fontSize = 11.sp, color = c.muted)
                            }
                        }
                        Surface(color = c.mint.copy(alpha = 0.14f), shape = RoundedCornerShape(9.dp)) {
                            Text(
                                s.refreshBtn,
                                fontSize = 11.5.sp,
                                fontWeight = FontWeight.ExtraBold,
                                color = c.mint,
                                modifier = Modifier.padding(horizontal = 10.dp, vertical = 5.dp)
                            )
                        }
                    }

                    HorizontalDivider(color = c.border.copy(alpha = 0.7f))

                    // Row 5: Collapsible API Server Connection
                    Row(
                        modifier = Modifier
                            .fillMaxWidth()
                            .clickable { showServerEditor = !showServerEditor }
                            .padding(vertical = 10.dp),
                        horizontalArrangement = Arrangement.SpaceBetween,
                        verticalAlignment = Alignment.CenterVertically
                    ) {
                        Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(12.dp)) {
                            Box(
                                modifier = Modifier
                                    .size(36.dp)
                                    .clip(RoundedCornerShape(11.dp))
                                    .background(c.yellow.copy(alpha = 0.14f)),
                                contentAlignment = Alignment.Center
                            ) {
                                Icon(Icons.Rounded.Dns, null, tint = c.yellow, modifier = Modifier.size(19.dp))
                            }
                            Column {
                                Text(s.serverApi, fontWeight = FontWeight.Bold, fontSize = 14.sp, color = c.text)
                                Text(
                                    if (state.isOffline) s.offlineMode else s.connected,
                                    fontSize = 11.sp,
                                    color = if (state.isOffline) c.yellow else c.mint
                                )
                            }
                        }
                        Icon(Icons.Rounded.ChevronRight, null, tint = c.muted, modifier = Modifier.size(18.dp))
                    }

                    AnimatedVisibility(visible = showServerEditor) {
                        Column(
                            modifier = Modifier.padding(bottom = 10.dp),
                            verticalArrangement = Arrangement.spacedBy(8.dp)
                        ) {
                            OutlinedTextField(
                                value = serverInput,
                                onValueChange = { serverInput = it },
                                singleLine = true,
                                shape = RoundedCornerShape(12.dp),
                                modifier = Modifier.fillMaxWidth()
                            )
                            Row(horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                                listOf(
                                    "USB" to "http://127.0.0.1:8000/api/v1/",
                                    "Emulator" to "http://10.0.2.2:8000/api/v1/"
                                ).forEach { (lbl, url) ->
                                    Surface(
                                        shape = RoundedCornerShape(9.dp),
                                        color = c.cardElevated,
                                        border = BorderStroke(1.dp, c.border),
                                        modifier = Modifier.clickable { serverInput = url }
                                    ) {
                                        Text(lbl, fontSize = 11.sp, fontWeight = FontWeight.Bold, color = c.text, modifier = Modifier.padding(horizontal = 10.dp, vertical = 5.dp))
                                    }
                                }
                            }
                            Button(
                                onClick = {
                                    onServerUrlChange(serverInput)
                                    showServerEditor = false
                                },
                                colors = ButtonDefaults.buttonColors(containerColor = c.mint, contentColor = c.onAccent),
                                shape = RoundedCornerShape(12.dp),
                                modifier = Modifier.fillMaxWidth()
                            ) {
                                Text(s.saveAddress, fontWeight = FontWeight.ExtraBold)
                            }
                        }
                    }
                }
            }
        }

        // 5. Tasteful Sign-Out Action + Version Footer
        item {
            Surface(
                onClick = onLogout,
                shape = RoundedCornerShape(16.dp),
                color = c.coral.copy(alpha = if (c.isDark) 0.12f else 0.09f),
                border = BorderStroke(1.dp, c.coral.copy(alpha = 0.28f)),
                modifier = Modifier.fillMaxWidth()
            ) {
                Row(
                    modifier = Modifier
                        .fillMaxWidth()
                        .padding(vertical = 14.dp),
                    horizontalArrangement = Arrangement.Center,
                    verticalAlignment = Alignment.CenterVertically
                ) {
                    Icon(Icons.AutoMirrored.Rounded.Logout, null, tint = c.coral, modifier = Modifier.size(18.dp))
                    Spacer(Modifier.width(8.dp))
                    Text(s.signOut, fontWeight = FontWeight.ExtraBold, fontSize = 14.5.sp, color = c.coral)
                }
            }
            Spacer(Modifier.height(10.dp))
            Text(
                "UniLine Campus OS · v1.0.0",
                fontSize = 11.sp,
                color = c.muted.copy(alpha = 0.7f),
                textAlign = TextAlign.Center,
                modifier = Modifier.fillMaxWidth()
            )
        }
    }

    if (showLanguagePicker) {
        LanguagePickerSheet(
            currentLanguage = state.language,
            onSelectLanguage = onLanguageChange,
            onDismiss = { showLanguagePicker = false }
        )
    }
}
