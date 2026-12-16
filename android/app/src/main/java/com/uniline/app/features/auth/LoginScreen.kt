package com.uniline.app.features.auth

import androidx.compose.animation.AnimatedVisibility
import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.rounded.Dns
import androidx.compose.material.icons.rounded.Language
import androidx.compose.material.icons.rounded.Lock
import androidx.compose.material.icons.rounded.Person
import androidx.compose.material.icons.rounded.Tune
import androidx.compose.material.icons.rounded.Visibility
import androidx.compose.material.icons.rounded.VisibilityOff
import com.uniline.app.ui.components.LanguagePickerSheet
import com.uniline.app.ui.theme.uniStrings
import androidx.compose.material3.Checkbox
import androidx.compose.material3.CheckboxDefaults
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.OutlinedTextFieldDefaults
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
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
import androidx.compose.ui.text.input.PasswordVisualTransformation
import androidx.compose.ui.text.input.VisualTransformation
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.uniline.app.R
import com.uniline.app.ui.theme.CampusSkylineCanvas
import com.uniline.app.ui.theme.UniLineLogoCanvas
import com.uniline.app.ui.theme.uniColors

@Composable
fun LoginScreen(
    initialServerUrl: String,
    currentLanguage: String = "ru",
    isLoading: Boolean,
    errorMessage: String?,
    onLanguageChange: (String) -> Unit = {},
    onLogin: (String, String, String) -> Unit
) {
    val c = MaterialTheme.uniColors
    val s = MaterialTheme.uniStrings
    var identifier by remember { mutableStateOf("") }
    var password by remember { mutableStateOf("") }
    var passwordVisible by remember { mutableStateOf(false) }
    var rememberMe by remember { mutableStateOf(true) }
    var serverUrl by remember { mutableStateOf(initialServerUrl) }
    var showServerConfig by remember { mutableStateOf(false) }
    var showLangPicker by remember { mutableStateOf(false) }

    val fieldColors = OutlinedTextFieldDefaults.colors(
        focusedContainerColor = c.card.copy(alpha = 0.92f),
        unfocusedContainerColor = c.card.copy(alpha = 0.85f),
        focusedBorderColor = c.mint,
        unfocusedBorderColor = c.border,
        focusedTextColor = c.text,
        unfocusedTextColor = c.text,
        focusedLeadingIconColor = c.mint,
        unfocusedLeadingIconColor = c.muted,
        focusedPlaceholderColor = c.muted,
        unfocusedPlaceholderColor = c.muted
    )

    Box(
        modifier = Modifier
            .fillMaxSize()
            .background(
                Brush.verticalGradient(listOf(c.loginBgTop, c.loginBgMid, c.loginBgBot))
            )
    ) {
        // Campus Skyline Illustration anchored at bottom (like reference)
        CampusSkylineCanvas(
            modifier = Modifier
                .align(Alignment.BottomCenter)
                .fillMaxWidth()
                .height(150.dp)
        )

        Column(
            modifier = Modifier
                .fillMaxSize()
                .verticalScroll(rememberScrollState())
                .padding(horizontal = 24.dp)
                .padding(top = 56.dp, bottom = 156.dp),
            horizontalAlignment = Alignment.CenterHorizontally,
            verticalArrangement = Arrangement.Center
        ) {
            // Glowing UniLine Brand Badge
            Box(
                modifier = Modifier
                    .size(72.dp)
                    .clip(RoundedCornerShape(22.dp))
                    .background(c.mint.copy(alpha = if (c.isDark) 0.16f else 0.13f))
                    .border(1.5.dp, c.mint.copy(alpha = 0.45f), RoundedCornerShape(22.dp)),
                contentAlignment = Alignment.Center
            ) {
                UniLineLogoCanvas(size = 42.dp)
            }
            Spacer(Modifier.height(16.dp))
            Text(
                stringResource(R.string.app_name),
                fontSize = 30.sp,
                fontWeight = FontWeight.ExtraBold,
                color = c.text,
                letterSpacing = (-0.5).sp
            )
            Spacer(Modifier.height(4.dp))
            Text(
                s.loginSubtitle,
                fontSize = 14.sp,
                fontWeight = FontWeight.Medium,
                color = c.muted
            )

            Spacer(Modifier.height(30.dp))

            // Username / Email Field
            OutlinedTextField(
                value = identifier,
                onValueChange = { identifier = it },
                placeholder = { Text(s.usernameOrEmail, fontSize = 14.sp) },
                leadingIcon = { Icon(Icons.Rounded.Person, null, modifier = Modifier.size(20.dp)) },
                singleLine = true,
                shape = RoundedCornerShape(16.dp),
                colors = fieldColors,
                modifier = Modifier.fillMaxWidth()
            )
            Spacer(Modifier.height(12.dp))

            // Password Field
            OutlinedTextField(
                value = password,
                onValueChange = { password = it },
                placeholder = { Text(s.password, fontSize = 14.sp) },
                leadingIcon = { Icon(Icons.Rounded.Lock, null, modifier = Modifier.size(20.dp)) },
                trailingIcon = {
                    IconButton(onClick = { passwordVisible = !passwordVisible }) {
                        Icon(
                            if (passwordVisible) Icons.Rounded.VisibilityOff else Icons.Rounded.Visibility,
                            contentDescription = null,
                            tint = c.muted,
                            modifier = Modifier.size(20.dp)
                        )
                    }
                },
                visualTransformation = if (passwordVisible) VisualTransformation.None else PasswordVisualTransformation(),
                singleLine = true,
                shape = RoundedCornerShape(16.dp),
                colors = fieldColors,
                modifier = Modifier.fillMaxWidth()
            )

            Spacer(Modifier.height(8.dp))

            // Remember me + Server Config Toggle
            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.SpaceBetween,
                verticalAlignment = Alignment.CenterVertically
            ) {
                Row(
                    verticalAlignment = Alignment.CenterVertically,
                    modifier = Modifier.clickable { rememberMe = !rememberMe }
                ) {
                    Checkbox(
                        checked = rememberMe,
                        onCheckedChange = { rememberMe = it },
                        colors = CheckboxDefaults.colors(
                            checkedColor = c.mint,
                            checkmarkColor = c.onAccent,
                            uncheckedColor = c.border
                        )
                    )
                    Text(s.rememberMe, fontSize = 13.sp, color = c.text)
                }

                Row(
                    verticalAlignment = Alignment.CenterVertically,
                    modifier = Modifier
                        .clip(RoundedCornerShape(10.dp))
                        .clickable { showServerConfig = !showServerConfig }
                        .padding(horizontal = 8.dp, vertical = 6.dp)
                ) {
                    Icon(Icons.Rounded.Tune, null, tint = c.mint, modifier = Modifier.size(15.dp))
                    Spacer(Modifier.width(4.dp))
                    Text(s.serverApi, fontSize = 12.sp, fontWeight = FontWeight.Bold, color = c.mint)
                }
            }

            // Collapsible API Server Config (hidden by default so UI stays super clean!)
            AnimatedVisibility(visible = showServerConfig) {
                Column(
                    modifier = Modifier
                        .fillMaxWidth()
                        .padding(top = 8.dp)
                        .clip(RoundedCornerShape(16.dp))
                        .background(c.card.copy(alpha = 0.92f))
                        .border(1.dp, c.border, RoundedCornerShape(16.dp))
                        .padding(12.dp),
                    verticalArrangement = Arrangement.spacedBy(8.dp)
                ) {
                    OutlinedTextField(
                        value = serverUrl,
                        onValueChange = { serverUrl = it },
                        label = { Text(s.serverUrl, fontSize = 12.sp) },
                        leadingIcon = { Icon(Icons.Rounded.Dns, null, modifier = Modifier.size(18.dp)) },
                        singleLine = true,
                        shape = RoundedCornerShape(12.dp),
                        colors = fieldColors,
                        modifier = Modifier.fillMaxWidth()
                    )
                    Row(horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                        listOf(
                            "USB" to "http://127.0.0.1:8000/api/v1/",
                            "Emulator" to "http://10.0.2.2:8000/api/v1/"
                        ).forEach { (lbl, url) ->
                            Surface(
                                shape = RoundedCornerShape(10.dp),
                                color = if (serverUrl == url) c.mint.copy(alpha = 0.16f) else c.cardElevated,
                                border = BorderStroke(1.dp, if (serverUrl == url) c.mint else c.border),
                                modifier = Modifier.clickable { serverUrl = url }
                            ) {
                                Text(
                                    lbl,
                                    fontSize = 11.sp,
                                    fontWeight = FontWeight.Bold,
                                    color = if (serverUrl == url) c.mint else c.muted,
                                    modifier = Modifier.padding(horizontal = 10.dp, vertical = 5.dp)
                                )
                            }
                        }
                    }
                }
            }

            if (!errorMessage.isNullOrBlank()) {
                Spacer(Modifier.height(10.dp))
                Surface(
                    shape = RoundedCornerShape(12.dp),
                    color = c.coral.copy(alpha = 0.14f),
                    border = BorderStroke(1.dp, c.coral.copy(alpha = 0.4f)),
                    modifier = Modifier.fillMaxWidth()
                ) {
                    Text(
                        errorMessage,
                        color = c.coral,
                        fontSize = 12.sp,
                        fontWeight = FontWeight.SemiBold,
                        modifier = Modifier.padding(horizontal = 12.dp, vertical = 8.dp)
                    )
                }
            }

            Spacer(Modifier.height(20.dp))

            // Vibrant Gradient Primary Pill Button ("Войти")
            val enabled = !isLoading && identifier.isNotBlank() && password.isNotBlank()
            Box(
                modifier = Modifier
                    .fillMaxWidth()
                    .height(54.dp)
                    .clip(RoundedCornerShape(16.dp))
                    .background(
                        if (enabled) Brush.horizontalGradient(listOf(c.mint, c.blue))
                        else Brush.horizontalGradient(listOf(c.border, c.border))
                    )
                    .clickable(enabled = enabled) {
                        onLogin(identifier.trim(), password, serverUrl.trim())
                    },
                contentAlignment = Alignment.Center
            ) {
                if (isLoading) {
                    CircularProgressIndicator(
                        modifier = Modifier.size(22.dp),
                        color = c.onAccent,
                        strokeWidth = 2.5.dp
                    )
                } else {
                    Text(
                        s.signIn,
                        fontWeight = FontWeight.ExtraBold,
                        fontSize = 16.sp,
                        color = if (enabled) c.onAccent else c.muted
                    )
                }
            }

            Spacer(Modifier.height(14.dp))
            Surface(
                onClick = { showLangPicker = true },
                shape = RoundedCornerShape(12.dp),
                color = c.card.copy(alpha = 0.8f),
                border = BorderStroke(1.dp, c.border)
            ) {
                Row(
                    modifier = Modifier.padding(horizontal = 12.dp, vertical = 7.dp),
                    verticalAlignment = Alignment.CenterVertically,
                    horizontalArrangement = Arrangement.spacedBy(6.dp)
                ) {
                    Icon(Icons.Rounded.Language, null, tint = c.mint, modifier = Modifier.size(15.dp))
                    Text("${s.languageLabel}: ${s.nativeName}", fontSize = 12.sp, fontWeight = FontWeight.Bold, color = c.text)
                }
            }
        }
    }

    if (showLangPicker) {
        LanguagePickerSheet(
            currentLanguage = currentLanguage,
            onSelectLanguage = onLanguageChange,
            onDismiss = { showLangPicker = false }
        )
    }
}
