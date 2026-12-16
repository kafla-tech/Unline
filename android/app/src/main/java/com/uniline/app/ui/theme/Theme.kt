package com.uniline.app.ui.theme

import androidx.compose.foundation.Canvas
import androidx.compose.foundation.isSystemInDarkTheme
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.size
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.darkColorScheme
import androidx.compose.material3.lightColorScheme
import androidx.compose.runtime.Composable
import androidx.compose.runtime.CompositionLocalProvider
import androidx.compose.runtime.Immutable
import androidx.compose.runtime.ReadOnlyComposable
import androidx.compose.runtime.staticCompositionLocalOf
import androidx.compose.ui.Modifier
import androidx.compose.ui.geometry.CornerRadius
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.geometry.Rect
import androidx.compose.ui.geometry.Size
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.Path
import androidx.compose.ui.graphics.StrokeCap
import androidx.compose.ui.graphics.drawscope.Stroke
import androidx.compose.ui.graphics.luminance
import androidx.compose.ui.unit.Dp
import androidx.compose.ui.unit.dp

// Legacy fallback tokens kept for compatibility
val UniBg = Color(0xFF0A0E17)
val UniSurface = Color(0xFF111827)
val UniCard = Color(0xFF151E2E)
val UniSecondary = Color(0xFF1B273C)
val UniBorder = Color(0xFF26334A)
val UniMint = Color(0xFF3DDC97)
val UniYellow = Color(0xFFFFC857)
val UniCoral = Color(0xFFFF7A85)
val UniBlue = Color(0xFF5A8BFF)
val UniPurple = Color(0xFFA78BFA)
val UniText = Color(0xFFF3F6FF)
val UniSecondaryText = Color(0xFF8F9BB1)

@Immutable
data class UniPalette(
    val isDark: Boolean,
    val bg: Color,
    val surface: Color,
    val card: Color,
    val cardElevated: Color,
    val border: Color,
    val text: Color,
    val muted: Color,
    val mint: Color,
    val blue: Color,
    val purple: Color,
    val coral: Color,
    val yellow: Color,
    val onAccent: Color,
    val heroStart: Color,
    val heroEnd: Color,
    val heroText: Color,
    val heroSub: Color,
    val heroEyebrow: Color,
    val loginBgTop: Color,
    val loginBgMid: Color,
    val loginBgBot: Color,
    val profileStart: Color,
    val profileEnd: Color,
    val navBg: Color
)

val DarkUniPalette = UniPalette(
    isDark = true,
    bg = Color(0xFF0A0E17),
    surface = Color(0xFF101725),
    card = Color(0xFF151E2E),
    cardElevated = Color(0xFF1C283D),
    border = Color(0xFF26344B),
    text = Color(0xFFF3F6FF),
    muted = Color(0xFF8F9BB1),
    mint = Color(0xFF3DDC97),
    blue = Color(0xFF5A8BFF),
    purple = Color(0xFFA78BFA),
    coral = Color(0xFFFF7A85),
    yellow = Color(0xFFFFC857),
    onAccent = Color(0xFF061519),
    heroStart = Color(0xFF103E42),
    heroEnd = Color(0xFF1A2D56),
    heroText = Color(0xFFF3F6FF),
    heroSub = Color(0xFFC2DBE8),
    heroEyebrow = Color(0xFF63F2C4),
    loginBgTop = Color(0xFF0F263B),
    loginBgMid = Color(0xFF0B1424),
    loginBgBot = Color(0xFF090D16),
    profileStart = Color(0xFF126356),
    profileEnd = Color(0xFF10243C),
    navBg = Color(0xFF0F1624)
)

// Crafted Daylight Light Theme — high contrast, crisp white cards over cool alabaster canvas
val LightUniPalette = UniPalette(
    isDark = false,
    bg = Color(0xFFEEF3F9),
    surface = Color(0xFFFFFFFF),
    card = Color(0xFFFFFFFF),
    cardElevated = Color(0xFFF1F5FB),
    border = Color(0xFFD2DDEC),
    text = Color(0xFF0F1A2E),
    muted = Color(0xFF52637D),
    mint = Color(0xFF0B9677),
    blue = Color(0xFF2E5CE6),
    purple = Color(0xFF6E4AE8),
    coral = Color(0xFFD93D4C),
    yellow = Color(0xFFB87809),
    onAccent = Color(0xFFFFFFFF),
    heroStart = Color(0xFFD1F4E8),
    heroEnd = Color(0xFFD8E6FF),
    heroText = Color(0xFF0E232F),
    heroSub = Color(0xFF314D64),
    heroEyebrow = Color(0xFF0B8A6E),
    loginBgTop = Color(0xFFD7F2E9),
    loginBgMid = Color(0xFFE7EFFA),
    loginBgBot = Color(0xFFEEF3F9),
    profileStart = Color(0xFFC7F0E2),
    profileEnd = Color(0xFFD7E4FF),
    navBg = Color(0xFFFFFFFF)
)

val LocalUniColors = staticCompositionLocalOf { DarkUniPalette }

val MaterialTheme.uniColors: UniPalette
    @Composable
    @ReadOnlyComposable
    get() = LocalUniColors.current

private val UniDarkColors = darkColorScheme(
    primary = DarkUniPalette.mint,
    onPrimary = DarkUniPalette.onAccent,
    secondary = DarkUniPalette.blue,
    tertiary = DarkUniPalette.purple,
    background = DarkUniPalette.bg,
    onBackground = DarkUniPalette.text,
    surface = DarkUniPalette.surface,
    onSurface = DarkUniPalette.text,
    surfaceVariant = DarkUniPalette.card,
    onSurfaceVariant = DarkUniPalette.muted,
    outline = DarkUniPalette.border,
    error = DarkUniPalette.coral
)

private val UniLightColors = lightColorScheme(
    primary = LightUniPalette.mint,
    onPrimary = LightUniPalette.onAccent,
    secondary = LightUniPalette.blue,
    tertiary = LightUniPalette.purple,
    background = LightUniPalette.bg,
    onBackground = LightUniPalette.text,
    surface = LightUniPalette.surface,
    onSurface = LightUniPalette.text,
    surfaceVariant = LightUniPalette.card,
    onSurfaceVariant = LightUniPalette.muted,
    outline = LightUniPalette.border,
    error = LightUniPalette.coral
)

@Composable
fun UniLineTheme(
    themeMode: String = "dark",
    language: String = "ru",
    content: @Composable () -> Unit
) {
    val useDark = when (themeMode) {
        "light" -> false
        "system" -> isSystemInDarkTheme()
        else -> true
    }
    val palette = if (useDark) DarkUniPalette else LightUniPalette
    val strings = uniStringsFor(language)
    CompositionLocalProvider(
        LocalUniColors provides palette,
        LocalUniStrings provides strings
    ) {
        MaterialTheme(
            colorScheme = if (useDark) UniDarkColors else UniLightColors,
            content = content
        )
    }
}

@Composable
fun UniLineLogoCanvas(size: Dp = 36.dp) {
    val c = MaterialTheme.uniColors
    Canvas(modifier = Modifier.size(size)) {
        val scale = this.size.width / 48f
        val stroke = Stroke(width = 5.5f * scale, cap = StrokeCap.Round)
        val brush = Brush.linearGradient(listOf(c.mint, c.blue))

        val outer = Path().apply {
            moveTo(10f * scale, 7f * scale)
            lineTo(10f * scale, 28f * scale)
            arcTo(
                rect = Rect(
                    offset = Offset(10f * scale, 14f * scale),
                    size = Size(28f * scale, 28f * scale)
                ),
                startAngleDegrees = 180f,
                sweepAngleDegrees = -180f,
                forceMoveTo = false
            )
            lineTo(38f * scale, 15f * scale)
        }
        drawPath(outer, brush = brush, style = stroke)

        val inner = Path().apply {
            moveTo(20f * scale, 7f * scale)
            lineTo(20f * scale, 28f * scale)
            arcTo(
                rect = Rect(
                    offset = Offset(20f * scale, 24f * scale),
                    size = Size(8f * scale, 8f * scale)
                ),
                startAngleDegrees = 180f,
                sweepAngleDegrees = -180f,
                forceMoveTo = false
            )
            lineTo(28f * scale, 15f * scale)
        }
        drawPath(inner, brush = brush, style = stroke)

        drawCircle(
            color = c.mint,
            radius = 3.6f * scale,
            center = Offset(38f * scale, 8.5f * scale)
        )
    }
}

/**
 * Stylized University Campus Skyline (inspired by the reference Splash & Login screens).
 * Automatically adapts colors for Dark and Light themes.
 */
@Composable
fun CampusSkylineCanvas(
    modifier: Modifier = Modifier
        .fillMaxWidth()
        .height(140.dp)
) {
    val c = MaterialTheme.uniColors
    val bldgBack = if (c.isDark) Color(0xFF13223A) else Color(0xFFC5D5EC)
    val bldgMid = if (c.isDark) Color(0xFF182C4A) else Color(0xFFAEBFD9)
    val bldgFront = if (c.isDark) Color(0xFF1E3557) else Color(0xFF93AACB)
    val windowWarm = if (c.isDark) Color(0xFFFFD88A) else Color(0xFFFFFFFF)
    val windowMint = c.mint.copy(alpha = if (c.isDark) 0.72f else 0.65f)

    Canvas(modifier = modifier) {
        val w = size.width
        val h = size.height

        // Soft horizon glow behind the central university dome
        drawCircle(
            brush = Brush.radialGradient(
                colors = listOf(c.mint.copy(alpha = if (c.isDark) 0.24f else 0.28f), Color.Transparent),
                center = Offset(w * 0.5f, h * 0.62f),
                radius = w * 0.45f
            ),
            radius = w * 0.45f,
            center = Offset(w * 0.5f, h * 0.62f)
        )

        // Left & right background campus wings
        drawRoundRect(bldgBack, Offset(w * 0.03f, h * 0.48f), Size(w * 0.20f, h * 0.52f), CornerRadius(8f, 8f))
        drawRoundRect(bldgBack, Offset(w * 0.77f, h * 0.44f), Size(w * 0.20f, h * 0.56f), CornerRadius(8f, 8f))

        // Mid-tier side buildings
        drawRoundRect(bldgMid, Offset(w * 0.16f, h * 0.36f), Size(w * 0.22f, h * 0.64f), CornerRadius(10f, 10f))
        drawRoundRect(bldgMid, Offset(w * 0.62f, h * 0.38f), Size(w * 0.22f, h * 0.62f), CornerRadius(10f, 10f))

        // Central historic University Main Hall + clock spire
        val mainLeft = w * 0.34f
        val mainW = w * 0.32f
        val mainTop = h * 0.28f
        drawRoundRect(bldgFront, Offset(mainLeft, mainTop), Size(mainW, h - mainTop), CornerRadius(10f, 10f))

        // Pediment roof triangle
        val roof = Path().apply {
            moveTo(mainLeft - 8f, mainTop + 4f)
            lineTo(w * 0.5f, h * 0.14f)
            lineTo(mainLeft + mainW + 8f, mainTop + 4f)
            close()
        }
        drawPath(roof, bldgFront)

        // Central Spire
        drawRoundRect(bldgMid, Offset(w * 0.47f, h * 0.06f), Size(w * 0.06f, h * 0.11f), CornerRadius(6f, 6f))
        drawCircle(c.mint, radius = 4.5f, center = Offset(w * 0.5f, h * 0.05f))

        // Illuminated arched windows on central hall
        val cols = 5
        val rows = 3
        val padX = mainW * 0.12f
        val stepX = (mainW - padX * 2) / cols
        for (r in 0 until rows) {
            for (col in 0 until cols) {
                val wx = mainLeft + padX + col * stepX + stepX * 0.18f
                val wy = mainTop + h * 0.12f + r * (h * 0.16f)
                val lit = (r + col) % 2 == 0
                drawRoundRect(
                    color = if (lit) windowWarm else windowMint.copy(alpha = 0.45f),
                    topLeft = Offset(wx, wy),
                    size = Size(stepX * 0.56f, h * 0.095f),
                    cornerRadius = CornerRadius(4f, 4f)
                )
            }
        }

        // Side building glowing windows
        for (r in 0..2) {
            drawRoundRect(windowWarm.copy(alpha = 0.7f), Offset(w * 0.20f, h * 0.46f + r * h * 0.15f), Size(w * 0.04f, h * 0.07f), CornerRadius(3f, 3f))
            drawRoundRect(windowMint, Offset(w * 0.27f, h * 0.46f + r * h * 0.15f), Size(w * 0.04f, h * 0.07f), CornerRadius(3f, 3f))
            drawRoundRect(windowMint, Offset(w * 0.67f, h * 0.48f + r * h * 0.15f), Size(w * 0.04f, h * 0.07f), CornerRadius(3f, 3f))
            drawRoundRect(windowWarm.copy(alpha = 0.7f), Offset(w * 0.74f, h * 0.48f + r * h * 0.15f), Size(w * 0.04f, h * 0.07f), CornerRadius(3f, 3f))
        }

        // Signature Metro Track line along the bottom
        drawLine(
            brush = Brush.horizontalGradient(listOf(c.blue, c.mint, c.purple)),
            start = Offset(0f, h - 6f),
            end = Offset(w, h - 6f),
            strokeWidth = 5f,
            cap = StrokeCap.Round
        )
        listOf(0.22f, 0.50f, 0.78f).forEachIndexed { idx, frac ->
            val col = when (idx) {
                0 -> c.blue
                1 -> c.mint
                else -> c.purple
            }
            drawCircle(c.bg, radius = 8f, center = Offset(w * frac, h - 6f))
            drawCircle(col, radius = 5f, center = Offset(w * frac, h - 6f))
        }
    }
}

fun parseHexColor(hex: String, fallback: Color = UniMint): Color = try {
    Color(android.graphics.Color.parseColor(hex))
} catch (_: Exception) {
    fallback
}

/**
 * Ensures subject colors from the server have strong readable contrast in Light Theme too.
 */
fun themeSafeAccent(hex: String, isDark: Boolean, fallback: Color = UniMint): Color {
    val raw = parseHexColor(hex, fallback)
    if (isDark) return raw
    return if (raw.luminance() > 0.45f) {
        Color(
            red = (raw.red * 0.62f).coerceIn(0f, 1f),
            green = (raw.green * 0.62f).coerceIn(0f, 1f),
            blue = (raw.blue * 0.62f).coerceIn(0f, 1f),
            alpha = 1f
        )
    } else raw
}
