package com.uniline.app.features.schedule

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
import androidx.compose.foundation.lazy.itemsIndexed
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.rounded.Close
import androidx.compose.material.icons.rounded.Lock
import androidx.compose.material.icons.rounded.Search
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.Card
import androidx.compose.material3.CardDefaults
import androidx.compose.material3.ExperimentalMaterial3Api
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.ModalBottomSheet
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.Surface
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
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.geometry.Size
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.PathEffect
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.uniline.app.R
import com.uniline.app.data.remote.ScheduleItemDto
import com.uniline.app.ui.components.EmptyState
import com.uniline.app.ui.components.ScheduleStation
import com.uniline.app.ui.components.SegmentedPillToggle
import com.uniline.app.ui.theme.parseHexColor
import com.uniline.app.ui.theme.themeSafeAccent
import com.uniline.app.ui.theme.uniColors
import com.uniline.app.ui.theme.uniStrings
import java.time.LocalDate
import java.time.LocalTime

private fun parseMinutes(hhmm: String): Int {
    val parts = hhmm.split(":")
    if (parts.size < 2) return 0
    return (parts[0].toIntOrNull() ?: 0) * 60 + (parts[1].toIntOrNull() ?: 0)
}

private val BARCODE_WEIGHTS = listOf(
    3, 1, 2, 1, 4, 1, 1, 2, 3, 1, 2, 2, 1, 3, 1, 1, 2, 4, 1, 2,
    1, 3, 1, 2, 1, 1, 3, 2, 1, 4, 1, 2, 1, 3, 2, 1, 2, 1, 3, 1
)

@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun SmartScheduleScreen(
    schedule: List<ScheduleItemDto>,
    userRole: String = "STUDENT",
    onSaveLessonNote: (String, String) -> Unit = { _, _ -> }
) {
    val c = MaterialTheme.uniColors
    val s = MaterialTheme.uniStrings
    val todayDow = LocalDate.now().dayOfWeek.value.coerceIn(1, 6)
    var selectedDay by remember { mutableIntStateOf(todayDow) }
    var isLineMode by remember { mutableStateOf(true) }
    var showSearch by remember { mutableStateOf(false) }
    var query by remember { mutableStateOf("") }
    var selectedTicket by remember { mutableStateOf<ScheduleItemDto?>(null) }

    val nowMinutes = LocalTime.now().let { it.hour * 60 + it.minute }
    val filteredAll = remember(schedule, query) {
        if (query.isBlank()) schedule
        else {
            val q = query.trim().lowercase()
            schedule.filter {
                it.subjectName.lowercase().contains(q) ||
                    it.teacherName.lowercase().contains(q) ||
                    it.roomNumber.lowercase().contains(q) ||
                    it.groupName.lowercase().contains(q)
            }
        }
    }

    val dayLessons = remember(filteredAll, selectedDay) {
        (if (selectedDay == 0) filteredAll else filteredAll.filter { it.dayOfWeek == selectedDay })
            .sortedWith(compareBy({ it.dayOfWeek }, { parseMinutes(it.startTime) }))
    }

    val days = s.daysShort

    Column(
        modifier = Modifier
            .fillMaxSize()
            .background(c.bg)
            .padding(horizontal = 16.dp)
    ) {
        // Reference-style Top Header
        Row(
            modifier = Modifier
                .fillMaxWidth()
                .padding(top = 12.dp, bottom = 10.dp),
            horizontalArrangement = Arrangement.SpaceBetween,
            verticalAlignment = Alignment.CenterVertically
        ) {
            Text(
                when (userRole) {
                    "TEACHER" -> s.myScheduleTitle
                    "ADMIN" -> s.campusScheduleTitle
                    else -> s.scheduleTitle
                },
                fontSize = 22.sp,
                fontWeight = FontWeight.ExtraBold,
                color = c.text
            )
            IconButton(
                onClick = {
                    showSearch = !showSearch
                    if (!showSearch) query = ""
                },
                modifier = Modifier
                    .size(40.dp)
                    .clip(RoundedCornerShape(12.dp))
                    .background(c.card)
                    .border(1.dp, c.border, RoundedCornerShape(12.dp))
            ) {
                Icon(
                    if (showSearch) Icons.Rounded.Close else Icons.Rounded.Search,
                    contentDescription = null,
                    tint = if (showSearch) c.mint else c.text,
                    modifier = Modifier.size(19.dp)
                )
            }
        }

        // Full-width Capsule Segmented Toggle
        SegmentedPillToggle(
            options = listOf(s.modeLine, s.modeTable),
            selectedIndex = if (isLineMode) 0 else 1,
            onSelect = { isLineMode = it == 0 }
        )

        AnimatedVisibility(visible = showSearch) {
            OutlinedTextField(
                value = query,
                onValueChange = { query = it },
                placeholder = { Text(s.searchPlaceholder, fontSize = 13.sp) },
                leadingIcon = { Icon(Icons.Rounded.Search, null, tint = c.muted) },
                singleLine = true,
                shape = RoundedCornerShape(14.dp),
                modifier = Modifier
                    .fillMaxWidth()
                    .padding(top = 10.dp)
            )
        }

        Spacer(Modifier.height(12.dp))

        // 7-column Day Selector Pills (active bright mint pill like reference!)
        Row(
            horizontalArrangement = Arrangement.spacedBy(5.dp),
            modifier = Modifier
                .fillMaxWidth()
                .padding(bottom = 12.dp)
        ) {
            days.forEach { (dayNum, label) ->
                val count = if (dayNum == 0) filteredAll.size else filteredAll.count { it.dayOfWeek == dayNum }
                val active = selectedDay == dayNum
                Surface(
                    shape = RoundedCornerShape(14.dp),
                    color = if (active) c.mint else c.card,
                    border = BorderStroke(1.dp, if (active) c.mint else c.border),
                    modifier = Modifier
                        .weight(1f)
                        .clickable { selectedDay = dayNum }
                ) {
                    Column(
                        horizontalAlignment = Alignment.CenterHorizontally,
                        modifier = Modifier.padding(vertical = 8.dp)
                    ) {
                        Text(
                            label,
                            fontWeight = FontWeight.ExtraBold,
                            fontSize = 12.sp,
                            color = if (active) c.onAccent else c.text
                        )
                        Text(
                            "$count",
                            fontSize = 10.sp,
                            fontWeight = FontWeight.Bold,
                            color = if (active) c.onAccent.copy(alpha = 0.85f) else c.muted
                        )
                    }
                }
            }
        }

        if (dayLessons.isEmpty()) {
            EmptyState(
                title = s.noTrainsToday,
                subtitle = s.noLessonsSelectedDay
            )
        } else if (isLineMode) {
            val youAreHereStr = s.youAreHere
            val breakStr = s.breakLabel
            LazyColumn(
                contentPadding = PaddingValues(bottom = 24.dp),
                modifier = Modifier.fillMaxSize()
            ) {
                itemsIndexed(dayLessons, key = { _, it -> it.id }) { idx, lesson ->
                    val prev = if (idx > 0 && dayLessons[idx - 1].dayOfWeek == lesson.dayOfWeek) dayLessons[idx - 1] else null
                    val breakMins = if (prev != null) parseMinutes(lesson.startTime) - parseMinutes(prev.endTime) else 0
                    val isCurrent = selectedDay == todayDow &&
                        nowMinutes >= parseMinutes(lesson.startTime) &&
                        nowMinutes < parseMinutes(lesson.endTime)

                    ScheduleStation(
                        lesson = lesson,
                        isCurrent = isCurrent,
                        isFirst = idx == 0,
                        isLast = idx == dayLessons.lastIndex,
                        breakMinutesBefore = breakMins,
                        breakTimeRange = if (prev != null && breakMins > 0) "${prev.endTime} – ${lesson.startTime}" else null,
                        youAreHereLabel = youAreHereStr,
                        breakLabel = breakStr,
                        onClick = { selectedTicket = lesson }
                    )
                }
            }
        } else {
            LazyColumn(
                verticalArrangement = Arrangement.spacedBy(8.dp),
                contentPadding = PaddingValues(bottom = 24.dp),
                modifier = Modifier.fillMaxSize()
            ) {
                itemsIndexed(dayLessons, key = { _, it -> it.id }) { _, lesson ->
                    val accent = themeSafeAccent(lesson.colorHex, c.isDark, c.mint)
                    Card(
                        modifier = Modifier
                            .fillMaxWidth()
                            .clickable { selectedTicket = lesson },
                        shape = RoundedCornerShape(16.dp),
                        colors = CardDefaults.cardColors(containerColor = c.card),
                        border = BorderStroke(1.dp, c.border)
                    ) {
                        Row(
                            modifier = Modifier
                                .fillMaxWidth()
                                .padding(14.dp),
                            verticalAlignment = Alignment.CenterVertically
                        ) {
                            Box(
                                modifier = Modifier
                                    .width(4.dp)
                                    .height(38.dp)
                                    .clip(RoundedCornerShape(99.dp))
                                    .background(accent)
                            )
                            Spacer(Modifier.width(10.dp))
                            Column(modifier = Modifier.width(56.dp)) {
                                Text(lesson.startTime, fontWeight = FontWeight.ExtraBold, color = c.mint, fontSize = 13.sp)
                                Text(lesson.endTime, fontSize = 11.sp, color = c.muted)
                            }
                            Column(modifier = Modifier.weight(1f)) {
                                Text(lesson.subjectName, fontWeight = FontWeight.Bold, fontSize = 14.sp, color = c.text)
                                Text(
                                    "${lesson.building} ${lesson.roomNumber} · ${if (userRole == "TEACHER") lesson.groupName else lesson.teacherName}",
                                    fontSize = 11.5.sp,
                                    color = c.muted
                                )
                            }
                            Surface(color = accent.copy(alpha = 0.14f), shape = RoundedCornerShape(8.dp)) {
                                Text(
                                    lesson.lessonType,
                                    fontSize = 10.sp,
                                    fontWeight = FontWeight.ExtraBold,
                                    color = accent,
                                    modifier = Modifier.padding(horizontal = 7.dp, vertical = 3.dp)
                                )
                            }
                        }
                    }
                }
            }
        }
    }

    // Signature White "Проездной" Metro Pass Bottom Sheet
    selectedTicket?.let { ticket ->
        val sameDay = dayLessons.filter { it.dayOfWeek == ticket.dayOfWeek }
        val stationNum = (sameDay.indexOfFirst { it.id == ticket.id } + 1).coerceAtLeast(1)
        val totalStations = sameDay.size.coerceAtLeast(1)
        MetroPassBottomSheet(
            ticket = ticket,
            stationNum = stationNum,
            totalStations = totalStations,
            userRole = userRole,
            onDismiss = { selectedTicket = null },
            onSaveLessonNote = onSaveLessonNote
        )
    }
}

@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun MetroPassBottomSheet(
    ticket: ScheduleItemDto,
    stationNum: Int,
    totalStations: Int,
    userRole: String,
    onDismiss: () -> Unit,
    onSaveLessonNote: (String, String) -> Unit = { _, _ -> }
) {
    val c = MaterialTheme.uniColors
    val s = MaterialTheme.uniStrings
    val sheetBg = c.surface
    val accent = parseHexColor(ticket.colorHex, c.mint)
    var noteInput by remember(ticket.id) { mutableStateOf("") }

    ModalBottomSheet(
        onDismissRequest = onDismiss,
        containerColor = sheetBg
    ) {
        Column(
            modifier = Modifier
                .fillMaxWidth()
                .padding(horizontal = 20.dp)
                .padding(bottom = 28.dp)
        ) {
            Text(s.lessonDetails, fontSize = 12.sp, color = c.muted)
            Text(s.passTitle, fontSize = 26.sp, fontWeight = FontWeight.ExtraBold, color = c.text)
            Spacer(Modifier.height(14.dp))

            // Crisp White Metro Pass Card
            Column(
                modifier = Modifier
                    .fillMaxWidth()
                    .clip(RoundedCornerShape(24.dp))
                    .background(Color(0xFFF6F8FC))
                    .border(1.dp, if (c.isDark) Color.Transparent else Color(0xFFD2DDEC), RoundedCornerShape(24.dp))
            ) {
                // Colored Station Header
                Column(
                    modifier = Modifier
                        .fillMaxWidth()
                        .background(accent)
                        .padding(horizontal = 20.dp, vertical = 18.dp)
                ) {
                    Text(
                        "${s.stationPrefix} $stationNum ${s.stationOf} $totalStations",
                        fontSize = 11.sp,
                        fontWeight = FontWeight.ExtraBold,
                        color = Color(0xFF08151D).copy(alpha = 0.78f),
                        letterSpacing = 1.sp
                    )
                    Spacer(Modifier.height(4.dp))
                    Text(
                        ticket.subjectName,
                        fontSize = 20.sp,
                        fontWeight = FontWeight.ExtraBold,
                        color = Color(0xFF08151D)
                    )
                }

                // Ticket Key-Value Rows
                Column(
                    modifier = Modifier
                        .fillMaxWidth()
                        .padding(horizontal = 20.dp, vertical = 14.dp),
                    verticalArrangement = Arrangement.spacedBy(10.dp)
                ) {
                    PassRow(s.passTime, "${ticket.startTime} – ${ticket.endTime}")
                    PassRow(s.passRoom, "${ticket.roomNumber}, ${ticket.building}")
                    if (userRole == "TEACHER") {
                        PassRow(s.passGroup, ticket.groupName)
                    } else {
                        PassRow(s.passTeacher, ticket.teacherName)
                    }
                    if (userRole == "ADMIN") {
                        PassRow(s.passGroup, ticket.groupName)
                    }
                    PassRow(s.passType, ticket.lessonType)
                }

                // Perforation Divider with Side Notches
                Box(modifier = Modifier.fillMaxWidth().height(22.dp)) {
                    Canvas(modifier = Modifier.fillMaxSize()) {
                        val cy = size.height / 2f
                        drawLine(
                            color = Color(0xFFB9C4D6),
                            start = Offset(18.dp.toPx(), cy),
                            end = Offset(size.width - 18.dp.toPx(), cy),
                            strokeWidth = 2.dp.toPx(),
                            pathEffect = PathEffect.dashPathEffect(floatArrayOf(16f, 12f), 0f)
                        )
                        drawCircle(color = sheetBg, radius = 11.dp.toPx(), center = Offset(0f, cy))
                        drawCircle(color = sheetBg, radius = 11.dp.toPx(), center = Offset(size.width, cy))
                    }
                }

                // Native Canvas Barcode
                Canvas(
                    modifier = Modifier
                        .fillMaxWidth()
                        .height(62.dp)
                        .padding(horizontal = 20.dp, vertical = 10.dp)
                ) {
                    val totalUnits = BARCODE_WEIGHTS.sum() + BARCODE_WEIGHTS.size
                    val unitW = size.width / totalUnits.toFloat()
                    var x = 0f
                    BARCODE_WEIGHTS.forEach { w ->
                        val barW = w * unitW
                        drawRect(
                            color = Color(0xFF0A0D16),
                            topLeft = Offset(x, 0f),
                            size = Size(barW, size.height)
                        )
                        x += barW + unitW
                    }
                }
            }

            // Student-only private note footer
            if (userRole == "STUDENT") {
                Spacer(Modifier.height(16.dp))
                Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(5.dp)) {
                    Text(s.privateNote, fontSize = 12.sp, color = c.muted)
                    Icon(Icons.Rounded.Lock, null, tint = c.yellow, modifier = Modifier.width(14.dp))
                    Text(s.onlyYouSee, fontSize = 12.sp, color = c.muted)
                }
                Spacer(Modifier.height(8.dp))
                Row(horizontalArrangement = Arrangement.spacedBy(8.dp), verticalAlignment = Alignment.CenterVertically) {
                    OutlinedTextField(
                        value = noteInput,
                        onValueChange = { noteInput = it },
                        placeholder = { Text(s.notePlaceholder, fontSize = 13.sp) },
                        singleLine = true,
                        shape = RoundedCornerShape(14.dp),
                        modifier = Modifier.weight(1f)
                    )
                    Button(
                        onClick = {
                            if (noteInput.isNotBlank()) {
                                onSaveLessonNote("${ticket.subjectName}: ${noteInput.trim()}", "")
                                noteInput = ""
                            }
                        },
                        colors = ButtonDefaults.buttonColors(containerColor = c.mint, contentColor = c.onAccent),
                        shape = RoundedCornerShape(14.dp)
                    ) {
                        Text(s.okShort, fontWeight = FontWeight.ExtraBold)
                    }
                }
            }
        }
    }
}

@Composable
private fun PassRow(label: String, value: String) {
    Row(
        modifier = Modifier.fillMaxWidth(),
        horizontalArrangement = Arrangement.SpaceBetween,
        verticalAlignment = Alignment.CenterVertically
    ) {
        Text(label, fontSize = 13.sp, color = Color(0xFF66758F), fontWeight = FontWeight.Medium)
        Text(value, fontSize = 13.5.sp, color = Color(0xFF0E1525), fontWeight = FontWeight.ExtraBold)
    }
}
