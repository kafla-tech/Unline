package kz.uniline.study;

import android.content.Context;
import android.graphics.Canvas;
import android.graphics.Paint;
import android.util.AttributeSet;
import android.view.View;

import java.util.Random;

/**
 * Декоративный штрих-код для карточки «Проездной» (детали пары).
 * Рисуется детерминированно по seed без сторонних библиотек.
 */
public class BarcodeView extends View {

    private final Paint barPaint = new Paint(Paint.ANTI_ALIAS_FLAG);
    private int seed = 42;

    public BarcodeView(Context context) {
        super(context);
        init();
    }

    public BarcodeView(Context context, AttributeSet attrs) {
        super(context, attrs);
        init();
    }

    public BarcodeView(Context context, AttributeSet attrs, int defStyleAttr) {
        super(context, attrs, defStyleAttr);
        init();
    }

    private void init() {
        barPaint.setColor(0xFF1A0E16);
        barPaint.setStyle(Paint.Style.FILL);
    }

    public void setSeed(int seed) {
        this.seed = seed;
        invalidate();
    }

    @Override
    protected void onDraw(Canvas canvas) {
        super.onDraw(canvas);
        int width = getWidth();
        int height = getHeight();
        if (width <= 0 || height <= 0) {
            return;
        }

        float density = getResources().getDisplayMetrics().density;
        float unit = Math.max(1.5f, 2.0f * density);
        float x = 0f;

        Random random = new Random(seed * 2654435761L);
        boolean drawBar = true;

        // Начинаем и заканчиваем плотными полосами, как в настоящем штрих-коде
        float guardWidth = unit * 1.5f;
        canvas.drawRect(0f, 0f, guardWidth, height, barPaint);
        x += guardWidth + unit;
        canvas.drawRect(x, 0f, x + guardWidth, height, barPaint);
        x += guardWidth + unit * 1.5f;

        float endLimit = width - (guardWidth * 2f + unit * 2.5f);
        while (x < endLimit) {
            int units = 1 + random.nextInt(drawBar ? 4 : 3);
            float barWidth = units * unit;
            if (x + barWidth > endLimit) {
                barWidth = endLimit - x;
            }
            if (drawBar && barWidth > 0f) {
                canvas.drawRect(x, 0f, x + barWidth, height, barPaint);
            }
            x += barWidth;
            drawBar = !drawBar;
        }

        float tailStart = width - (guardWidth * 2f + unit);
        canvas.drawRect(tailStart, 0f, tailStart + guardWidth, height, barPaint);
        canvas.drawRect(width - guardWidth, 0f, width, height, barPaint);
    }
}
