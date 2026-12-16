package com.uniline.app.ui.components

import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.Canvas
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.IntrinsicSize
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxHeight
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.rounded.Assignment
import androidx.compose.material.icons.rounded.Check
import androidx.compose.material.icons.rounded.ChevronRight
import androidx.compose.material.icons.rounded.Coffee
import androidx.compose.material.icons.rounded.ErrorOutline
import androidx.compose.material.icons.rounded.Schedule
import androidx.compose.material.icons.rounded.Train
import androidx.compose.material3.AlertDialog
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.Card
import androidx.compose.material3.CardDefaults
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.ExperimentalMaterial3Api
import androidx.compose.material3.Icon
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.ModalBottomSheet
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import com.uniline.app.ui.theme.uniStrings
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.geometry.Size
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.Path
import androidx.compose.ui.graphics.StrokeCap
import androidx.compose.ui.graphics.StrokeJoin
import androidx.compose.ui.graphics.drawscope.Stroke
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.Dp
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.uniline.app.data.remote.AssignmentDto
import com.uniline.app.data.remote.GradeDto
import com.uniline.app.data.remote.NotificationItemDto
import com.uniline.app.data.remote.ScheduleItemDto
import com.uniline.app.ui.theme.themeSafeAccent
import com.uniline.app.ui.theme.uniColors

/**
 * Full-width Capsule Segmented Pill Toggle (Линия | Таблица, Активные | Завершённые, Семестр | Год | Всё время)
 */
@Composable
fun SegmentedPillToggle(
    options: List<String>,
    selectedIndex: Int,
    onSelect: (Int) -> Unit,
    modifier: Modifier = Modifier
) {
    val c = MaterialTheme.uniColors
    Row(
        modifier = modifier
            .fillMaxWidth()
            .clip(RoundedCornerShape(99.dp))
            .background(c.card)
            .border(1.dp, c.border, RoundedCornerShape(99.dp))
            .padding(4.dp),
        horizontalArrangement = Arrangement.spacedBy(4.dp)
    ) {
        options.forEachIndexed { idx, label ->
            val active = idx == selectedIndex
            Box(
                modifier = Modifier
                    .weight(1f)
                    .clip(RoundedCornerShape(99.dp))
                    .background(
                        if (active) Brush.horizontalGradient(listOf(c.mint, c.mint.copy(alpha = 0.85f)))
                        else Brush.horizontalGradient(listOf(Color.Transparent, Color.Transparent))
                    )
                    .clickable { onSelect(idx) }
                    .padding(vertical = 10.dp),
                contentAlignment = Alignment.Center
            ) {
                Text(
                    label,
                    fontSize = 13.sp,
                    fontWeight = if (active) FontWeight.ExtraBold else FontWeight.SemiBold,
                    color = if (active) c.onAccent else c.muted,
                    maxLines = 1,
                    overflow = TextOverflow.Ellipsis
                )
            }
        }
    }
}

/**
 * Compact 3-in-a-row KPI tile matching the reference Home screen (5 Пар | 92% Посещ. | 4.8 GPA)
 */
@Composable
fun KpiMiniTile(
    value: String,
    label: String,
    accent: Color,
    modifier: Modifier = Modifier,
    onClick: (() -> Unit)? = null
) {
    val c = MaterialTheme.uniColors
    Card(
        modifier = modifier.then(if (onClick != null) Modifier.clickable(onClick = onClick) else Modifier),
        shape = RoundedCornerShape(18.dp),
        colors = CardDefaults.cardColors(containerColor = c.card),
        border = BorderStroke(1.dp, c.border)
    ) {
        Column(
            modifier = Modifier
                .fillMaxWidth()
                .padding(vertical = 14.dp, horizontal = 8.dp),
            horizontalAlignment = Alignment.CenterHorizontally
        ) {
            Text(
                value,
                fontSize = 22.sp,
                fontWeight = FontWeight.ExtraBold,
                color = accent,
                maxLines = 1
            )
            Spacer(Modifier.height(3.dp))
            Text(
                label,
                fontSize = 10.5.sp,
                fontWeight = FontWeight.Medium,
                color = c.muted,
                textAlign = TextAlign.Center,
                maxLines = 1,
                overflow = TextOverflow.Ellipsis
            )
        }
    }
}

@Composable
fun DashboardCard(
    title: String,
    value: String,
    subtitle: String? = null,
    accent: Color,
    icon: ImageVector? = null,
    modifier: Modifier = Modifier
) {
    val c = MaterialTheme.uniColors
    Card(
        modifier = modifier,
        shape = RoundedCornerShape(18.dp),
        colors = CardDefaults.cardColors(containerColor = c.card),
        border = BorderStroke(1.dp, c.border)
    ) {
        Column(modifier = Modifier.padding(14.dp)) {
            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.SpaceBetween,
                verticalAlignment = Alignment.CenterVertically
            ) {
                Text(title, fontSize = 11.5.sp, fontWeight = FontWeight.SemiBold, color = c.muted, maxLines = 1, overflow = TextOverflow.Ellipsis)
                if (icon != null) {
                    Box(
                        modifier = Modifier
                            .size(28.dp)
                            .clip(RoundedCornerShape(8.dp))
                            .background(accent.copy(alpha = 0.14f)),
                        contentAlignment = Alignment.Center
                    ) {
                        Icon(icon, contentDescription = null, tint = accent, modifier = Modifier.size(15.dp))
                    }
                }
            }
            Spacer(Modifier.height(8.dp))
            Text(value, fontSize = 23.sp, fontWeight = FontWeight.ExtraBold, color = c.text)
            if (!subtitle.isNullOrBlank()) {
                Spacer(Modifier.height(2.dp))
                Text(subtitle, fontSize = 11.sp, color = accent, fontWeight = FontWeight.SemiBold, maxLines = 1)
            }
        }
    }
}

/**
 * Multi-Segment Canvas Donut Chart matching the reference "Успеваемость" screen.
 */
@Composable
fun GradesDonutChartCard(
    gpa5: String,
    excellentPct: Int,
    goodPct: Int,
    satisfactoryPct: Int,
    subtitle: String = "Средний балл"
) {
    val c = MaterialTheme.uniColors
    Card(
        shape = RoundedCornerShape(22.dp),
        colors = CardDefaults.cardColors(containerColor = c.card),
        border = BorderStroke(1.dp, c.border),
        modifier = Modifier.fillMaxWidth()
    ) {
        Row(
            modifier = Modifier
                .fillMaxWidth()
                .padding(18.dp),
            verticalAlignment = Alignment.CenterVertically,
            horizontalArrangement = Arrangement.spacedBy(20.dp)
        ) {
            Box(modifier = Modifier.size(124.dp), contentAlignment = Alignment.Center) {
                Canvas(modifier = Modifier.fillMaxSize()) {
                    val strokeW = 14.dp.toPx()
                    val inset = strokeW / 2f
                    val arcSize = Size(size.width - strokeW, size.height - strokeW)
                    val topLeft = Offset(inset, inset)

                    drawArc(
                        color = c.border,
                        startAngle = 0f,
                        sweepAngle = 360f,
                        useCenter = false,
                        topLeft = topLeft,
                        size = arcSize,
                        style = Stroke(width = strokeW)
                    )

                    val total = (excellentPct + goodPct + satisfactoryPct).coerceAtLeast(1).toFloat()
                    var start = -90f
                    val segments = listOf(
                        excellentPct to c.mint,
                        goodPct to c.blue,
                        satisfactoryPct to c.yellow
                    )
                    segments.forEach { (pct, color) ->
                        if (pct > 0) {
                            val sweep = (pct / total) * 360f
                            drawArc(
                                color = color,
                                startAngle = start,
                                sweepAngle = (sweep - 3f).coerceAtLeast(2f),
                                useCenter = false,
                                topLeft = topLeft,
                                size = arcSize,
                                style = Stroke(width = strokeW, cap = StrokeCap.Round)
                            )
                            start += sweep
                        }
                    }
                }
                Column(horizontalAlignment = Alignment.CenterHorizontally) {
                    Text(gpa5, fontSize = 28.sp, fontWeight = FontWeight.ExtraBold, color = c.text)
                    Text(subtitle, fontSize = 10.sp, color = c.muted, fontWeight = FontWeight.Medium)
                }
            }

            Column(
                modifier = Modifier.weight(1f),
                verticalArrangement = Arrangement.spacedBy(10.dp)
            ) {
                val s = MaterialTheme.uniStrings
                LegendRow(s.excellent, "$excellentPct%", c.mint)
                LegendRow(s.good, "$goodPct%", c.blue)
                LegendRow(s.satisfactory, "$satisfactoryPct%", c.yellow)
            }
        }
    }
}

@Composable
private fun LegendRow(label: String, value: String, color: Color) {
    val c = MaterialTheme.uniColors
    Row(
        modifier = Modifier.fillMaxWidth(),
        horizontalArrangement = Arrangement.SpaceBetween,
        verticalAlignment = Alignment.CenterVertically
    ) {
        Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(8.dp)) {
            Box(modifier = Modifier.size(9.dp).clip(CircleShape).background(color))
            Text(label, fontSize = 13.sp, color = c.text, fontWeight = FontWeight.Medium)
        }
        Text(value, fontSize = 13.sp, color = c.text, fontWeight = FontWeight.ExtraBold)
    }
}

/**
 * Smooth Canvas Line Chart matching "Динамика успеваемости" from the reference.
 */
@Composable
fun PerformanceLineChartCard(
    title: String = "",
    points: List<Pair<String, Float>>
) {
    val c = MaterialTheme.uniColors
    val s = MaterialTheme.uniStrings
    val resolvedTitle = title.ifBlank { s.dynamicsTitle }
    val safePoints = if (points.size >= 2) points else listOf(
        "09" to 78f, "10" to 84f, "11" to 82f, "12" to 91f, "01" to 95f
    )
    Card(
        shape = RoundedCornerShape(22.dp),
        colors = CardDefaults.cardColors(containerColor = c.card),
        border = BorderStroke(1.dp, c.border),
        modifier = Modifier.fillMaxWidth()
    ) {
        Column(modifier = Modifier.padding(16.dp)) {
            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.SpaceBetween,
                verticalAlignment = Alignment.CenterVertically
            ) {
                Text(resolvedTitle, fontSize = 14.sp, fontWeight = FontWeight.ExtraBold, color = c.text)
                Text(s.periodSemester, fontSize = 11.5.sp, fontWeight = FontWeight.Bold, color = c.mint)
            }
            Spacer(Modifier.height(14.dp))
            Canvas(
                modifier = Modifier
                    .fillMaxWidth()
                    .height(110.dp)
            ) {
                val padX = 12.dp.toPx()
                val padY = 10.dp.toPx()
                val plotW = size.width - padX * 2
                val plotH = size.height - padY * 2

                // Horizontal guide lines
                for (i in 0..2) {
                    val y = padY + (plotH / 2f) * i
                    drawLine(
                        color = c.border.copy(alpha = 0.7f),
                        start = Offset(padX, y),
                        end = Offset(size.width - padX, y),
                        strokeWidth = 1.dp.toPx()
                    )
                }

                val coords = safePoints.mapIndexed { idx, (_, value) ->
                    val fracX = idx.toFloat() / (safePoints.size - 1).coerceAtLeast(1)
                    val normY = ((value.coerceIn(50f, 100f) - 50f) / 50f)
                    Offset(padX + fracX * plotW, padY + plotH * (1f - normY))
                }

                val linePath = Path().apply {
                    moveTo(coords.first().x, coords.first().y)
                    for (i in 1 until coords.size) {
                        val prev = coords[i - 1]
                        val curr = coords[i]
                        val midX = (prev.x + curr.x) / 2f
                        cubicTo(midX, prev.y, midX, curr.y, curr.x, curr.y)
                    }
                }

                val fillPath = Path().apply {
                    addPath(linePath)
                    lineTo(coords.last().x, size.height)
                    lineTo(coords.first().x, size.height)
                    close()
                }
                drawPath(
                    path = fillPath,
                    brush = Brush.verticalGradient(
                        listOf(c.mint.copy(alpha = 0.28f), Color.Transparent)
                    )
                )
                drawPath(
                    path = linePath,
                    brush = Brush.horizontalGradient(listOf(c.blue, c.mint)),
                    style = Stroke(width = 3.dp.toPx(), cap = StrokeCap.Round, join = StrokeJoin.Round)
                )

                coords.forEachIndexed { idx, pt ->
                    drawCircle(c.card, radius = 5.5.dp.toPx(), center = pt)
                    drawCircle(if (idx == coords.lastIndex) c.mint else c.blue, radius = 3.5.dp.toPx(), center = pt)
                }
            }
            Spacer(Modifier.height(6.dp))
            Row(modifier = Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween) {
                safePoints.forEach { (lbl, _) ->
                    Text(lbl, fontSize = 10.5.sp, color = c.muted, fontWeight = FontWeight.Medium)
                }
            }
        }
    }
}

/**
 * Reference-styled Metro Line Station with glowing gradient rail, yellow "Вы здесь" pill & crisp card.
 */
@Composable
fun ScheduleStation(
    lesson: ScheduleItemDto,
    isCurrent: Boolean,
    isFirst: Boolean,
    isLast: Boolean,
    breakMinutesBefore: Int,
    breakTimeRange: String?,
    youAreHereLabel: String,
    breakLabel: String,
    onClick: () -> Unit
) {
    val c = MaterialTheme.uniColors
    val lineColor = themeSafeAccent(lesson.colorHex, c.isDark, c.mint)

    Column(modifier = Modifier.fillMaxWidth()) {
        // Break station node (hollow dot on rail + clean subtle card like reference)
        if (breakMinutesBefore > 0 && breakTimeRange != null) {
            Row(
                modifier = Modifier
                    .fillMaxWidth()
                    .height(IntrinsicSize.Min),
                verticalAlignment = Alignment.CenterVertically
            ) {
                Column(
                    horizontalAlignment = Alignment.CenterHorizontally,
                    modifier = Modifier.width(34.dp).fillMaxHeight()
                ) {
                    Box(modifier = Modifier.width(3.5.dp).weight(1f).background(c.border))
                    Box(
                        modifier = Modifier
                            .size(11.dp)
                            .clip(CircleShape)
                            .background(c.bg)
                            .border(2.5.dp, c.muted.copy(alpha = 0.7f), CircleShape)
                    )
                    Box(modifier = Modifier.width(3.5.dp).weight(1f).background(c.border))
                }
                Spacer(Modifier.width(8.dp))
                Row(
                    modifier = Modifier
                        .weight(1f)
                        .padding(vertical = 5.dp)
                        .clip(RoundedCornerShape(12.dp))
                        .background(c.cardElevated.copy(alpha = 0.75f))
                        .border(1.dp, c.border, RoundedCornerShape(12.dp))
                        .padding(horizontal = 12.dp, vertical = 7.dp),
                    verticalAlignment = Alignment.CenterVertically,
                    horizontalArrangement = Arrangement.spacedBy(8.dp)
                ) {
                    Icon(Icons.Rounded.Coffee, null, tint = c.yellow, modifier = Modifier.size(14.dp))
                    Text(
                        "$breakLabel  ·  $breakTimeRange ($breakMinutesBefore ${MaterialTheme.uniStrings.minShort})",
                        fontSize = 11.5.sp,
                        fontWeight = FontWeight.Medium,
                        color = c.muted
                    )
                }
            }
        }

        // "Вы здесь" yellow pointer pill right above current station (matching reference!)
        if (isCurrent) {
            Row(
                verticalAlignment = Alignment.CenterVertically,
                modifier = Modifier.padding(start = 12.dp, bottom = 4.dp, top = 4.dp)
            ) {
                Box(
                    modifier = Modifier
                        .size(10.dp)
                        .clip(CircleShape)
                        .background(c.yellow)
                )
                Spacer(Modifier.width(12.dp))
                Surface(
                    color = c.yellow,
                    shape = RoundedCornerShape(99.dp)
                ) {
                    Text(
                        youAreHereLabel,
                        fontSize = 10.5.sp,
                        fontWeight = FontWeight.ExtraBold,
                        color = Color(0xFF14120B),
                        modifier = Modifier.padding(horizontal = 10.dp, vertical = 3.dp)
                    )
                }
            }
        }

        // Main Station Node + Card
        Row(
            modifier = Modifier
                .fillMaxWidth()
                .height(IntrinsicSize.Min)
        ) {
            // Vertical Metro Line Rail
            Column(
                horizontalAlignment = Alignment.CenterHorizontally,
                modifier = Modifier.width(34.dp).fillMaxHeight()
            ) {
                Box(
                    modifier = Modifier
                        .width(4.dp)
                        .height(22.dp)
                        .background(
                            if (isFirst && breakMinutesBefore <= 0) Color.Transparent
                            else lineColor.copy(alpha = 0.6f)
                        )
                )
                // Station Circle with soft halo
                Box(
                    modifier = Modifier
                        .size(if (isCurrent) 24.dp else 20.dp)
                        .clip(CircleShape)
                        .background(lineColor.copy(alpha = 0.22f)),
                    contentAlignment = Alignment.Center
                ) {
                    Box(
                        modifier = Modifier
                            .size(if (isCurrent) 14.dp else 12.dp)
                            .clip(CircleShape)
                            .background(lineColor)
                            .border(2.dp, c.bg, CircleShape)
                    )
                }
                Box(
                    modifier = Modifier
                        .width(4.dp)
                        .weight(1f)
                        .background(
                            if (isLast) Brush.verticalGradient(listOf(Color.Transparent, Color.Transparent))
                            else Brush.verticalGradient(listOf(lineColor.copy(alpha = 0.7f), c.border))
                        )
                )
            }

            Spacer(Modifier.width(8.dp))

            Card(
                modifier = Modifier
                    .weight(1f)
                    .padding(vertical = 5.dp)
                    .clickable(onClick = onClick),
                shape = RoundedCornerShape(18.dp),
                colors = CardDefaults.cardColors(
                    containerColor = if (isCurrent) {
                        if (c.isDark) Color(0xFF172739) else Color(0xFFF0FBF7)
                    } else c.card
                ),
                border = BorderStroke(
                    width = if (isCurrent) 1.5.dp else 1.dp,
                    color = if (isCurrent) c.mint else c.border
                )
            ) {
                Row(
                    modifier = Modifier
                        .fillMaxWidth()
                        .padding(14.dp),
                    verticalAlignment = Alignment.CenterVertically
                ) {
                    Column(modifier = Modifier.weight(1f)) {
                        Row(
                            verticalAlignment = Alignment.CenterVertically,
                            horizontalArrangement = Arrangement.spacedBy(8.dp)
                        ) {
                            Text(
                                lesson.subjectName,
                                fontSize = 15.sp,
                                fontWeight = FontWeight.ExtraBold,
                                color = c.text,
                                maxLines = 1,
                                overflow = TextOverflow.Ellipsis,
                                modifier = Modifier.weight(1f, fill = false)
                            )
                            Surface(
                                color = lineColor.copy(alpha = 0.14f),
                                shape = RoundedCornerShape(7.dp)
                            ) {
                                Text(
                                    lesson.lessonType,
                                    fontSize = 9.5.sp,
                                    fontWeight = FontWeight.ExtraBold,
                                    color = lineColor,
                                    modifier = Modifier.padding(horizontal = 6.dp, vertical = 2.dp)
                                )
                            }
                        }
                        Spacer(Modifier.height(5.dp))
                        Text(
                            "${lesson.startTime} – ${lesson.endTime}  •  ${lesson.roomNumber} (${lesson.building})",
                            fontSize = 12.sp,
                            fontWeight = FontWeight.SemiBold,
                            color = c.muted
                        )
                        Spacer(Modifier.height(2.dp))
                        Text(
                            "${lesson.teacherName}  ·  ${lesson.groupName}",
                            fontSize = 11.5.sp,
                            color = c.muted.copy(alpha = 0.85f),
                            maxLines = 1,
                            overflow = TextOverflow.Ellipsis
                        )
                    }
                    Spacer(Modifier.width(6.dp))
                    Icon(
                        Icons.Rounded.ChevronRight,
                        contentDescription = null,
                        tint = c.muted,
                        modifier = Modifier.size(20.dp)
                    )
                }
            }
        }
    }
}

@Composable
fun GradeCard(grade: GradeDto) {
    val c = MaterialTheme.uniColors
    val accent = themeSafeAccent(grade.subjectColor, c.isDark, c.mint)
    Card(
        modifier = Modifier.fillMaxWidth(),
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
                    .size(38.dp)
                    .clip(CircleShape)
                    .background(accent.copy(alpha = 0.15f)),
                contentAlignment = Alignment.Center
            ) {
                Text(
                    grade.subjectName.take(1).uppercase(),
                    fontWeight = FontWeight.ExtraBold,
                    color = accent,
                    fontSize = 15.sp
                )
            }
            Spacer(Modifier.width(12.dp))
            Column(modifier = Modifier.weight(1f)) {
                Text(grade.subjectName, fontWeight = FontWeight.Bold, fontSize = 14.sp, color = c.text, maxLines = 1, overflow = TextOverflow.Ellipsis)
                Text(
                    grade.comment?.takeIf { it.isNotBlank() } ?: grade.gradedAt.take(10),
                    fontSize = 11.5.sp,
                    color = c.muted,
                    maxLines = 1,
                    overflow = TextOverflow.Ellipsis
                )
            }
            Spacer(Modifier.width(10.dp))
            Column(horizontalAlignment = Alignment.End) {
                Text(
                    "${grade.score.toInt()} ${MaterialTheme.uniStrings.pointsShort}",
                    fontWeight = FontWeight.ExtraBold,
                    color = accent,
                    fontSize = 15.sp
                )
                Text(
                    grade.letterGrade,
                    fontSize = 11.sp,
                    fontWeight = FontWeight.Bold,
                    color = c.muted
                )
            }
        }
    }
}

@Composable
fun AssignmentCard(assignment: AssignmentDto, onSubmitClick: (() -> Unit)? = null) {
    val c = MaterialTheme.uniColors
    val s = MaterialTheme.uniStrings
    val accent = themeSafeAccent(assignment.subjectColor, c.isDark, c.purple)
    val (statusLabel, statusColor) = when (assignment.status) {
        "CHECKED" -> s.statusChecked to c.mint
        "SUBMITTED" -> s.statusSubmitted to c.yellow
        "IN_PROGRESS" -> s.statusInProgress to c.blue
        "OVERDUE" -> s.statusOverdue to c.coral
        else -> s.statusNew to c.purple
    }

    Card(
        modifier = Modifier.fillMaxWidth(),
        shape = RoundedCornerShape(18.dp),
        colors = CardDefaults.cardColors(containerColor = c.card),
        border = BorderStroke(1.dp, c.border)
    ) {
        Column(modifier = Modifier.padding(14.dp)) {
            Row(verticalAlignment = Alignment.CenterVertically) {
                Box(
                    modifier = Modifier
                        .size(44.dp)
                        .clip(RoundedCornerShape(13.dp))
                        .background(accent.copy(alpha = 0.16f)),
                    contentAlignment = Alignment.Center
                ) {
                    Icon(Icons.Rounded.Assignment, null, tint = accent, modifier = Modifier.size(22.dp))
                }
                Spacer(Modifier.width(12.dp))
                Column(modifier = Modifier.weight(1f)) {
                    Text(
                        assignment.subjectName,
                        fontSize = 11.5.sp,
                        fontWeight = FontWeight.Bold,
                        color = accent,
                        maxLines = 1,
                        overflow = TextOverflow.Ellipsis
                    )
                    Text(
                        assignment.title,
                        fontSize = 14.5.sp,
                        fontWeight = FontWeight.ExtraBold,
                        color = c.text,
                        maxLines = 2,
                        overflow = TextOverflow.Ellipsis
                    )
                }
            }
            if (assignment.description.isNotBlank()) {
                Spacer(Modifier.height(6.dp))
                Text(
                    assignment.description,
                    fontSize = 12.sp,
                    color = c.muted,
                    maxLines = 2,
                    overflow = TextOverflow.Ellipsis
                )
            }
            Spacer(Modifier.height(10.dp))
            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.SpaceBetween,
                verticalAlignment = Alignment.CenterVertically
            ) {
                Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                    Surface(color = statusColor.copy(alpha = 0.15f), shape = RoundedCornerShape(8.dp)) {
                        Text(
                            statusLabel,
                            fontSize = 10.5.sp,
                            fontWeight = FontWeight.ExtraBold,
                            color = statusColor,
                            modifier = Modifier.padding(horizontal = 8.dp, vertical = 4.dp)
                        )
                    }
                    Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(4.dp)) {
                        Icon(Icons.Rounded.Schedule, null, tint = c.muted, modifier = Modifier.size(13.dp))
                        Text("${s.duePrefix} ${assignment.dueAt.take(10)}", fontSize = 11.sp, color = c.muted)
                    }
                }
                if (onSubmitClick != null && assignment.status != "CHECKED" && assignment.status != "SUBMITTED") {
                    Button(
                        onClick = onSubmitClick,
                        colors = ButtonDefaults.buttonColors(containerColor = c.mint, contentColor = c.onAccent),
                        shape = RoundedCornerShape(10.dp)
                    ) {
                        Text(s.submitBtn, fontSize = 12.sp, fontWeight = FontWeight.ExtraBold)
                    }
                }
            }
        }
    }
}

@Composable
fun NotificationItem(item: NotificationItemDto) {
    val c = MaterialTheme.uniColors
    Card(
        modifier = Modifier.fillMaxWidth(),
        shape = RoundedCornerShape(16.dp),
        colors = CardDefaults.cardColors(containerColor = c.card),
        border = BorderStroke(1.dp, if (item.isRead) c.border else c.mint.copy(alpha = 0.55f))
    ) {
        Column(modifier = Modifier.padding(14.dp)) {
            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.SpaceBetween,
                verticalAlignment = Alignment.CenterVertically
            ) {
                Text(item.title, fontWeight = FontWeight.Bold, fontSize = 14.sp, color = c.text, modifier = Modifier.weight(1f))
                if (!item.isRead) {
                    Box(modifier = Modifier.size(8.dp).clip(CircleShape).background(c.mint))
                }
            }
            Spacer(Modifier.height(4.dp))
            Text(item.body, fontSize = 12.sp, color = c.muted)
            Spacer(Modifier.height(5.dp))
            Text(item.createdAt.take(16).replace("T", " "), fontSize = 10.5.sp, color = c.muted.copy(alpha = 0.8f))
        }
    }
}

@Composable
fun UserAvatar(
    name: String,
    size: Dp = 48.dp,
    showVerifiedBadge: Boolean = false,
    modifier: Modifier = Modifier
) {
    val c = MaterialTheme.uniColors
    val initials = name.split(" ").filter { it.isNotBlank() }.take(2).joinToString("") { it.first().uppercase() }.ifBlank { "U" }
    Box(modifier = modifier.size(size)) {
        Box(
            modifier = Modifier
                .fillMaxSize()
                .clip(CircleShape)
                .background(Brush.linearGradient(listOf(c.mint, c.blue)))
                .border(2.dp, c.bg, CircleShape),
            contentAlignment = Alignment.Center
        ) {
            Text(
                initials,
                fontWeight = FontWeight.ExtraBold,
                color = c.onAccent,
                fontSize = (size.value * 0.34f).sp
            )
        }
        if (showVerifiedBadge) {
            Box(
                modifier = Modifier
                    .align(Alignment.BottomEnd)
                    .size(22.dp)
                    .clip(CircleShape)
                    .background(c.mint)
                    .border(2.dp, c.bg, CircleShape),
                contentAlignment = Alignment.Center
            ) {
                Icon(Icons.Rounded.Check, null, tint = c.onAccent, modifier = Modifier.size(13.dp))
            }
        }
    }
}

@Composable
fun EmptyState(title: String, subtitle: String = "") {
    val c = MaterialTheme.uniColors
    Column(
        modifier = Modifier
            .fillMaxWidth()
            .padding(vertical = 44.dp, horizontal = 24.dp),
        horizontalAlignment = Alignment.CenterHorizontally
    ) {
        Box(
            modifier = Modifier
                .size(64.dp)
                .clip(RoundedCornerShape(20.dp))
                .background(c.mint.copy(alpha = 0.14f)),
            contentAlignment = Alignment.Center
        ) {
            Icon(Icons.Rounded.Train, contentDescription = null, tint = c.mint, modifier = Modifier.size(32.dp))
        }
        Spacer(Modifier.height(14.dp))
        Text(title, fontWeight = FontWeight.ExtraBold, fontSize = 16.sp, color = c.text, textAlign = TextAlign.Center)
        if (subtitle.isNotBlank()) {
            Spacer(Modifier.height(4.dp))
            Text(subtitle, fontSize = 12.5.sp, color = c.muted, textAlign = TextAlign.Center)
        }
    }
}

@Composable
fun LoadingState() {
    val c = MaterialTheme.uniColors
    Box(modifier = Modifier.fillMaxWidth().padding(48.dp), contentAlignment = Alignment.Center) {
        CircularProgressIndicator(color = c.mint)
    }
}

@Composable
fun ErrorState(message: String, onRetry: () -> Unit) {
    val c = MaterialTheme.uniColors
    Column(
        modifier = Modifier.fillMaxWidth().padding(32.dp),
        horizontalAlignment = Alignment.CenterHorizontally
    ) {
        Icon(Icons.Rounded.ErrorOutline, contentDescription = null, tint = c.coral, modifier = Modifier.size(40.dp))
        Spacer(Modifier.height(10.dp))
        Text(message, color = c.coral, fontSize = 13.sp)
        Spacer(Modifier.height(12.dp))
        Button(onClick = onRetry) { Text("Повторить") }
    }
}

@Composable
fun ConfirmationDialog(
    title: String,
    message: String,
    onConfirm: () -> Unit,
    onDismiss: () -> Unit
) {
    val c = MaterialTheme.uniColors
    AlertDialog(
        onDismissRequest = onDismiss,
        title = { Text(title, fontWeight = FontWeight.Bold) },
        text = { Text(message) },
        confirmButton = { TextButton(onClick = onConfirm) { Text("OK", color = c.coral) } },
        dismissButton = { TextButton(onClick = onDismiss) { Text("✕") } }
    )
}

/**
 * Interactive Language Selection Bottom Sheet (Русский / Қазақша / English)
 */
@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun LanguagePickerSheet(
    currentLanguage: String,
    onSelectLanguage: (String) -> Unit,
    onDismiss: () -> Unit
) {
    val c = MaterialTheme.uniColors
    val s = MaterialTheme.uniStrings
    val items = listOf(
        Triple("ru", "🇷🇺", "Русский" to "Основной язык интерфейса"),
        Triple("kk", "🇰🇿", "Қазақша" to "Қазақ тіліндегі интерфейс"),
        Triple("en", "🇬🇧", "English" to "English interface")
    )

    ModalBottomSheet(
        onDismissRequest = onDismiss,
        containerColor = c.surface
    ) {
        Column(
            modifier = Modifier
                .fillMaxWidth()
                .padding(horizontal = 20.dp)
                .padding(bottom = 30.dp),
            verticalArrangement = Arrangement.spacedBy(10.dp)
        ) {
            Text(s.languagePickerTitle, fontSize = 21.sp, fontWeight = FontWeight.ExtraBold, color = c.text)
            Text(s.languagePickerSub, fontSize = 12.5.sp, color = c.muted)
            Spacer(Modifier.height(4.dp))

            items.forEach { (code, flag, labels) ->
                val selected = currentLanguage.equals(code, ignoreCase = true)
                Card(
                    modifier = Modifier
                        .fillMaxWidth()
                        .clickable {
                            onSelectLanguage(code)
                            onDismiss()
                        },
                    shape = RoundedCornerShape(18.dp),
                    colors = CardDefaults.cardColors(
                        containerColor = if (selected) c.mint.copy(alpha = if (c.isDark) 0.14f else 0.10f) else c.card
                    ),
                    border = BorderStroke(
                        width = if (selected) 1.5.dp else 1.dp,
                        color = if (selected) c.mint else c.border
                    )
                ) {
                    Row(
                        modifier = Modifier
                            .fillMaxWidth()
                            .padding(horizontal = 16.dp, vertical = 14.dp),
                        verticalAlignment = Alignment.CenterVertically
                    ) {
                        Box(
                            modifier = Modifier
                                .size(42.dp)
                                .clip(RoundedCornerShape(13.dp))
                                .background(c.cardElevated),
                            contentAlignment = Alignment.Center
                        ) {
                            Text(flag, fontSize = 20.sp)
                        }
                        Spacer(Modifier.width(14.dp))
                        Column(modifier = Modifier.weight(1f)) {
                            Text(
                                labels.first,
                                fontSize = 15.5.sp,
                                fontWeight = FontWeight.ExtraBold,
                                color = if (selected) c.mint else c.text
                            )
                            Text(labels.second, fontSize = 11.5.sp, color = c.muted)
                        }
                        if (selected) {
                            Box(
                                modifier = Modifier
                                    .size(26.dp)
                                    .clip(CircleShape)
                                    .background(c.mint),
                                contentAlignment = Alignment.Center
                            ) {
                                Icon(Icons.Rounded.Check, null, tint = c.onAccent, modifier = Modifier.size(16.dp))
                            }
                        }
                    }
                }
            }
        }
    }
}
